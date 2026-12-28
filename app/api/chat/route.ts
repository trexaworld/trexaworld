import crypto from "node:crypto";

import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import {
  CHAT_REJECTION_TEXT,
  checkChatText,
  cleanChatText,
} from "@/lib/chatFilter";
import {
  CHAT_GAP_SECONDS,
  CHAT_MAX_LENGTH,
  NICKNAME_NEEDED,
} from "@/lib/chatLimits";
import { listChatMessages, postChatMessage } from "@/lib/chatStore";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getNickname } from "@/lib/nicknameStore";

const NO_STORE = { "Cache-Control": "no-store" };

const bodySchema = z.object({
  body: z.string().max(1_000),
  countryCode: z.string().max(3).nullish(),
});

const POST_ERRORS = {
  banned: [403, "You can't post in this chat."],
  slow: [429, `One message every ${CHAT_GAP_SECONDS} seconds. Breathe.`],
  unavailable: [503, "Chat is overwhelmed. Try again in a moment."],
} as const;

export async function GET(request: NextRequest) {
  await connection();
  const messages = await listChatMessages();
  const etag = `W/"${crypto
    .createHash("sha1")
    .update(messages.map((message) => message.id).join())
    .digest("base64url")
    .slice(0, 16)}"`;
  const headers = { ...NO_STORE, ETag: etag };

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }
  return NextResponse.json({ messages }, { headers });
}

export async function POST(request: NextRequest) {
  await connection();
  const fail = (status: number, error: string) =>
    NextResponse.json({ error }, { status, headers: NO_STORE });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "That message didn't make sense.");

  const body = cleanChatText(parsed.data.body, CHAT_MAX_LENGTH);
  const rejection = checkChatText(body);
  if (rejection) return fail(422, CHAT_REJECTION_TEXT[rejection]);

  const name = await getNickname(request).catch(() => undefined);
  if (name === undefined) return fail(...POST_ERRORS.unavailable);
  if (name === null) {
    return NextResponse.json(
      { error: "Pick a nickname first.", code: NICKNAME_NEEDED },
      { status: 401, headers: NO_STORE },
    );
  }

  const { voterKey } = await detectNetworkIdentity(request);
  const result = await postChatMessage({
    authorKey: voterKey,
    name,
    countryCode: getCountryByCode(parsed.data.countryCode ?? "")?.code ?? null,
    body,
  });

  if (!result.ok) {
    const [status, error] = POST_ERRORS[result.reason];
    return fail(status, error);
  }
  return NextResponse.json({ message: result.message }, { headers: NO_STORE });
}
