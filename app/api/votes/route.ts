import { NextResponse, connection } from "next/server";

import { shareJson } from "@/lib/cacheHeaders";
import { listChatMessages } from "@/lib/chatStore";
import { withNotices } from "@/lib/notices";
import { DESK_IS_DOWN, NO_STORE } from "@/lib/player";
import { VERSION } from "@/lib/version";
import { getWorldSnapshot } from "@/lib/voteStore";

const FRESH_SECONDS = 3;
const STALE_SECONDS = 6;

/**
 * Nothing here depends on who asks, so the CDN answers nearly every visitor and
 * the database sees the same small load however many people are watching.
 */
export async function GET() {
  await connection();
  // The last messages travel along, so showing them costs no extra request.
  const [snapshot, messages] = await Promise.all([
    getWorldSnapshot(),
    listChatMessages().catch(() => []),
  ]);
  if (!snapshot) {
    return NextResponse.json(
      { error: DESK_IS_DOWN },
      { status: 503, headers: NO_STORE },
    );
  }
  // Kept nowhere past the end of the hour, when everybody waits for the winner.
  const left = Math.floor((Date.parse(snapshot.roundEndsAt) - Date.now()) / 1_000);
  const fresh = Math.max(1, Math.min(FRESH_SECONDS, left));
  const stale = Math.max(0, Math.min(STALE_SECONDS, left - fresh));
  return shareJson({ ...snapshot, chat: withNotices(messages).slice(-3), version: VERSION }, fresh, stale);
}
