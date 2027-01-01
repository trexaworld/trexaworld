import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { checkChatName } from "@/lib/chatFilter";
import { mayJoin } from "@/lib/connection";
import { hasHumanPass } from "@/lib/humanPass";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getBoost } from "@/lib/inviteStore";
import { isHolder } from "@/lib/holderStore";
import { locateVisitor, whyBlocked } from "@/lib/player";
import { claimNickname, getOtherNames, getPlayer, nicknameKey } from "@/lib/nicknameStore";
import {
  createVisitorToken,
  hashVisitorToken,
  readVisitorToken,
  writeVisitorToken,
} from "@/lib/visitor";

const NO_STORE = { "Cache-Control": "no-store" };
const bodySchema = z.object({
  name: z.string().max(100),
  /** Made up by the site for somebody new: never in place of a name they have. */
  isFirst: z.boolean().optional(),
});

const CLAIM_ERRORS = {
  taken: [409, "Someone already has that nickname."],
  limit: [429, "Too many new nicknames from your network today."],
  network: [
    409,
    "One nickname per connection. Change it on the device that made it.",
  ],
  unavailable: [503, "Couldn't save that. Try again in a moment."],
} as const;

/** Who and where the visitor is; with ?names, what they were called before. */
export async function GET(request: NextRequest) {
  await connection();
  if (request.nextUrl.searchParams.has("names")) {
    try {
      const player = await getPlayer(request);
      const names = player
        ? await getOtherNames(player.name)
        : { current: null, old: [] };
      return NextResponse.json(names, { headers: NO_STORE });
    } catch (error) {
      console.error(error);
      return NextResponse.json(
        { error: "Try again in a moment." },
        { status: 503, headers: NO_STORE },
      );
    }
  }
  const countryCode = locateVisitor(request)?.code ?? null;
  const blocked = whyBlocked(request);
  try {
    const [player, { voterKey }] = await Promise.all([
      getPlayer(request),
      detectNetworkIdentity(request),
    ]);
    const isHolding = player ? await isHolder(player.ownerKey) : false;
    return NextResponse.json({
      name: player?.name ?? null,
      countryCode,
      blocked,
      needsCheck: !blocked && !hasHumanPass(request, voterKey),
      isHolder: isHolding,
      boost: player && !isHolding ? await getBoost(player.ownerKey) : null,
    }, { headers: NO_STORE });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ name: null, countryCode, blocked }, { headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  await connection();
  const fail = (status: number, error: string) =>
    NextResponse.json({ error }, { status, headers: NO_STORE });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const checked = checkChatName(parsed.success ? parsed.data.name : "");
  if ("error" in checked) return fail(422, checked.error);
  const { name } = checked;
  if (nicknameKey(name).length < 2) {
    return fail(422, "That nickname won't work. Try another.");
  }

  const blocked = whyBlocked(request);
  if (blocked) return fail(403, blocked);

  const token = readVisitorToken(request) ?? createVisitorToken();
  const { voterKey, areaKey } = await detectNetworkIdentity(request);
  // At the same time: somebody is waiting for their first strike.
  const [player, isWelcome] = await Promise.all([
    parsed.data?.isFirst ? getPlayer(request).catch(() => undefined) : null,
    // Only somebody new counts: changing a nickname is free.
    readVisitorToken(request) ||
      mayJoin(areaKey, hashVisitorToken(token)).catch(() => false),
  ]);
  if (player === undefined) return fail(...CLAIM_ERRORS.unavailable);
  if (player) return NextResponse.json({ name: player.name }, { headers: NO_STORE });
  if (!isWelcome) return fail(...CLAIM_ERRORS.limit);
  const result = await claimNickname({
    name,
    ownerKey: hashVisitorToken(token),
    networkKey: voterKey,
  });
  if (result !== "ok") {
    const [status, error] = CLAIM_ERRORS[result];
    return fail(status, error);
  }
  const response = NextResponse.json({ name }, { headers: NO_STORE });
  writeVisitorToken(response, token);
  return response;
}
