import { NextRequest, NextResponse, connection } from "next/server";

import { getInviteCode } from "@/lib/inviteStore";
import { getPlayer } from "@/lib/nicknameStore";
import { DESK_IS_DOWN, NO_STORE, refuse, whyBlocked } from "@/lib/player";

/** The code for the player's own links. */
export async function POST(request: NextRequest) {
  await connection();
  const blocked = whyBlocked(request);
  if (blocked) return refuse(403, blocked);
  try {
    const player = await getPlayer(request);
    if (!player) return refuse(401, "Pick a nickname first.");
    return NextResponse.json(
      { code: await getInviteCode(player.ownerKey) },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error(error);
    return refuse(503, DESK_IS_DOWN);
  }
}
