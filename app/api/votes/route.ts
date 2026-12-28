import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { checkComplaintNote } from "@/lib/chatFilter";
import { COMPLAINT_REASON_IDS, OWN_REASON } from "@/lib/complaints";
import { getNickname } from "@/lib/nicknameStore";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import { touchAndCountActiveUsers } from "@/lib/presenceStore";
import {
  computeSnapshotEtag,
  fileComplaint,
  getWorldVoteSnapshot,
} from "@/lib/voteStore";

const voteBodySchema = z.object({
  countryCode: z.string().trim().min(2).max(3),
  reason: z.enum(COMPLAINT_REASON_IDS),
  note: z.string().max(1_000).nullish(),
});

const BURST_WINDOW_MS = 10_000;
const MAX_POST_BURST_PER_IP = 12;
const burstTracker = new Map<string, { count: number; resetAt: number }>();

function checkPostBurstLimit(voterKey: string): boolean {
  const now = Date.now();
  if (burstTracker.size > 10_000) {
    for (const [k, v] of burstTracker.entries()) {
      if (v.resetAt <= now) burstTracker.delete(k);
    }
  }
  const existing = burstTracker.get(voterKey);
  if (!existing || existing.resetAt <= now) {
    burstTracker.set(voterKey, { count: 1, resetAt: now + BURST_WINDOW_MS });
    return true;
  }
  if (existing.count >= MAX_POST_BURST_PER_IP) {
    return false;
  }
  existing.count += 1;
  return true;
}

function resolveVisitorSessionId(
  request: NextRequest,
  fallbackKey: string,
): string {
  const headerSid = request.headers.get("x-visitor-id")?.trim();
  if (headerSid && /^[a-zA-Z0-9_-]{8,64}$/.test(headerSid)) {
    return headerSid;
  }
  const querySid = request.nextUrl.searchParams.get("sid")?.trim();
  if (querySid && /^[a-zA-Z0-9_-]{8,64}$/.test(querySid)) {
    return querySid;
  }
  return fallbackKey;
}

export async function GET(request: NextRequest) {
  await connection();

  const identity = await detectNetworkIdentity(request);
  const visitorSid = resolveVisitorSessionId(request, identity.voterKey);
  const [activeUsers, snapshot] = await Promise.all([
    touchAndCountActiveUsers(visitorSid),
    getWorldVoteSnapshot(identity, 1),
  ]);
  const fullSnapshot = { ...snapshot, activeUsers };
  const etag = computeSnapshotEtag(fullSnapshot);

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json(fullSnapshot, {
    headers: {
      ETag: etag,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: NextRequest) {
  await connection();

  const identity = await detectNetworkIdentity(request);
  if (!checkPostBurstLimit(identity.voterKey)) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please slow down." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = voteBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Pick a country and a reason." },
      { status: 400 },
    );
  }

  let note: string | null = null;
  if (parsed.data.reason === OWN_REASON.id) {
    const checked = checkComplaintNote(parsed.data.note ?? "");
    if ("error" in checked) {
      return NextResponse.json(
        { ok: false, error: checked.error },
        { status: 422, headers: { "Cache-Control": "no-store" } },
      );
    }
    note = checked.note;
  }

  const name = await getNickname(request).catch(() => undefined);
  if (!name) {
    const isDown = name === undefined;
    return NextResponse.json(
      {
        ok: false,
        code: isDown ? undefined : NICKNAME_NEEDED,
        error: isDown
          ? "The complaint desk is overwhelmed. Try again in a moment."
          : "Pick a nickname first.",
      },
      {
        status: isDown ? 503 : 401,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const visitorSid = resolveVisitorSessionId(request, identity.voterKey);
  const activeUsers = await touchAndCountActiveUsers(visitorSid);
  const result = await fileComplaint(
    parsed.data.countryCode,
    parsed.data.reason,
    note,
    name,
    identity,
    activeUsers,
  );

  return NextResponse.json(
    {
      ok: result.status === 200,
      error: result.error,
      complaint: result.complaint,
      ...result.snapshot,
    },
    {
      status: result.status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
