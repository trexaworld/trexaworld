import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { giveHumanPass, isHumanAnswer } from "@/lib/humanPass";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { NO_STORE, refuse } from "@/lib/player";

const bodySchema = z.object({ token: z.string().min(1).max(2_048) });

/** Trades a passed check for half an hour of play. */
export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !(await isHumanAnswer(parsed.data.token))) {
    return refuse(403, "Couldn't tell you from a bot. Try again.");
  }
  const { voterKey } = await detectNetworkIdentity(request);
  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  giveHumanPass(response, voterKey);
  return response;
}
