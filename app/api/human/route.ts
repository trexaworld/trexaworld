import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { HUMAN_FAILURES } from "@/lib/humanFailures";
import { giveHumanPass, isHumanAnswer } from "@/lib/humanPass";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { NO_STORE, refuse } from "@/lib/player";

const bodySchema = z.union([
  z.object({ token: z.string().min(1).max(2_048) }),
  z.object({ failure: z.enum(HUMAN_FAILURES) }),
]);

/** Trades a passed check for half an hour of play. */
export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (parsed.success && "failure" in parsed.data) {
    console.warn(`[human] Not passed: ${parsed.data.failure}`);
    return NextResponse.json({ ok: false }, { headers: NO_STORE });
  }
  if (!parsed.success || !("token" in parsed.data) || !(await isHumanAnswer(parsed.data.token))) {
    return refuse(403, "Couldn't tell you from a bot. Try again.");
  }
  const { voterKey } = await detectNetworkIdentity(request);
  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  giveHumanPass(response, voterKey);
  return response;
}
