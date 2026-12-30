import { NextResponse, connection } from "next/server";

import { sharedFor } from "@/lib/cacheHeaders";
import { listChatMessages } from "@/lib/chatStore";
import { DESK_IS_DOWN, NO_STORE } from "@/lib/player";
import { getWorldSnapshot } from "@/lib/voteStore";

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
  return NextResponse.json({ ...snapshot, chat: messages.slice(-3) }, {
    headers: sharedFor(3, 6),
  });
}
