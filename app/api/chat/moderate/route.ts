import crypto from "node:crypto";

import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { listForModeration, moderateChatMessage } from "@/lib/chatStore";
import { getServerEnv } from "@/lib/env";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { safeCache } from "@/lib/redis";
import { listWrittenComplaints, removeComplaintWords } from "@/lib/voteStore";

const NO_STORE = { "Cache-Control": "no-store" };
const MIN_TOKEN_LENGTH = 20;
const MAX_FAILURES = 8;
const LOCKOUT_SECONDS = 15 * 60;

const actionSchema = z.union([
  z.object({
    messageId: z.uuid(),
    action: z.enum(["hide", "restore", "ban", "unban"]),
  }),
  z.object({ complaintId: z.uuid(), action: z.literal("remove-words") }),
]);

const sha256 = (value: string) =>
  crypto.createHash("sha256").update(value).digest();

/** Returns an error response, or null when the caller is the moderator. */
async function rejectUnlessModerator(
  request: NextRequest,
): Promise<NextResponse | null> {
  const expected = getServerEnv().MODERATOR_TOKEN;
  if (expected.length < MIN_TOKEN_LENGTH) {
    return NextResponse.json(
      { error: `Set MODERATOR_TOKEN (at least ${MIN_TOKEN_LENGTH} characters) on the server first.` },
      { status: 503, headers: NO_STORE },
    );
  }

  const { voterKey } = await detectNetworkIdentity(request);
  const failureKey = `chat:moderator-failures:${voterKey}`;
  const failures = (await safeCache.get<number>(failureKey)) ?? 0;
  if (failures >= MAX_FAILURES) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in 15 minutes." },
      { status: 429, headers: NO_STORE },
    );
  }

  const given = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (given && crypto.timingSafeEqual(sha256(given), sha256(expected))) {
    return null;
  }
  await safeCache.set(failureKey, failures + 1, LOCKOUT_SECONDS);
  return NextResponse.json(
    { error: "Wrong moderator token." },
    { status: 401, headers: NO_STORE },
  );
}

async function listResponse() {
  const [messages, notes] = await Promise.all([
    listForModeration(),
    listWrittenComplaints(),
  ]);
  return NextResponse.json(
    messages ? { messages, notes } : { error: "Couldn't load messages." },
    { status: messages ? 200 : 503, headers: NO_STORE },
  );
}

export async function GET(request: NextRequest) {
  await connection();
  return (await rejectUnlessModerator(request)) ?? listResponse();
}

export async function POST(request: NextRequest) {
  await connection();
  const rejected = await rejectUnlessModerator(request);
  if (rejected) return rejected;

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }
  const { data } = parsed;
  const ok =
    "complaintId" in data
      ? await removeComplaintWords(data.complaintId)
      : await moderateChatMessage(data.messageId, data.action);
  return ok
    ? listResponse()
    : NextResponse.json({ error: "That action failed." }, { status: 503 });
}
