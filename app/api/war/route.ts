import { NextRequest, NextResponse, after, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import { AMMO } from "@/lib/ammo";
import { noteAmmo } from "@/lib/ammoStore";
import { COOLDOWN_SECONDS } from "@/lib/complaints";
import { HOLDER_COOLDOWN_SECONDS } from "@/lib/holder";
import { isHolder } from "@/lib/holderStore";
import { INVITE_CODE } from "@/lib/boost";
import { creditInviter, getBoost } from "@/lib/inviteStore";
import { announce } from "@/lib/liveServer";
import { identifyPlayer, NO_STORE, refuse, refuseTurn } from "@/lib/player";
import { attackCountry, getCountryWait } from "@/lib/voteStore";
import { WARM_UP_SECONDS } from "@/lib/war";
import { readWarmUp } from "@/lib/warmUp";

const code = z.string().trim().min(2).max(3);
const bodySchema = z.object({
  countryCode: code,
  targetCode: code,
  /** Whose link they came through. */
  invitedBy: z.string().regex(INVITE_CODE).nullish().catch(null),
  ammo: z.enum(AMMO).optional().catch(undefined),
});

export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(400, "Pick a country to fight for.");
  const country = getCountryByCode(parsed.data.countryCode);
  const target = getCountryByCode(parsed.data.targetCode);
  if (!country || !target) {
    return refuse(400, "Pick a country to fight for.");
  }
  if (target.code === country.code) {
    return refuse(400, "That's your own country. Read the room.");
  }

  const player = await identifyPlayer(request, country.code);
  if (player instanceof Response) return player;
  // Switching sides is fine; using it against the country you are in is not.
  if (player.originCode === target.code) {
    return refuse(400, "You can't attack the country you are in.");
  }
  const [isHolding, countryWait] = await Promise.all([
    isHolder(player.ownerKey),
    getCountryWait(country.code),
  ]);
  // Before anything is used up: neither their own turn nor a faster pace is lost.
  if (countryWait) {
    return refuse(429, "Your country has used its 4 attacks this minute. Your turn is next.", {
      nextAt: countryWait,
    });
  }
  const [boost, warmUp] = await Promise.all([
    isHolding ? null : getBoost(player.ownerKey),
    readWarmUp(player.voterKey),
  ]);
  const usual = isHolding ? HOLDER_COOLDOWN_SECONDS : (boost?.pace ?? COOLDOWN_SECONDS);
  const result = await attackCountry({
    ...player,
    targetCode: target.code,
    isHolder: isHolding,
    waitSeconds: warmUp.isWarm ? Math.min(usual, WARM_UP_SECONDS) : usual,
  });
  if ("error" in result) {
    return refuseTurn(
      result,
      player.isShared
        ? "Someone on your internet connection just attacked. You share one turn."
        : isHolding || boost
          ? "Too soon. Even the fast ones have to wait."
          : "One attack a minute. Even wars have rules.",
    );
  }
  const { invitedBy, ammo } = parsed.data;
  const attack = { ...result.attack, ammo };
  await Promise.all([
    noteAmmo(attack.number, ammo),
    warmUp.use().catch((error: unknown) => console.error("[warm-up]", error)),
  ]);
  announce({ attacks: [attack] });
  if (!player.isShared) {
    after(() =>
      creditInviter(invitedBy ?? null, player).catch((error: unknown) => console.error(error)),
    );
  }
  return NextResponse.json(
    { ...result, attack, boost, isWarmUpOver: warmUp.isLast && usual === COOLDOWN_SECONDS },
    { headers: NO_STORE },
  );
}
