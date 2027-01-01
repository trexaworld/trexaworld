import { NextResponse, connection } from "next/server";

import { sharedFor } from "@/lib/cacheHeaders";
import { NO_STORE } from "@/lib/player";
import { getTopPlayers } from "@/lib/voteStore";

/** Who attacked most in the last day, whatever their country. The same for everyone. */
export async function GET() {
  await connection();
  const standings = await getTopPlayers();
  return NextResponse.json(standings ?? { players: [], others: [] }, {
    status: standings ? 200 : 503,
    headers: standings ? sharedFor(60, 120) : NO_STORE,
  });
}
