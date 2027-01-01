import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import { AMMO } from "@/lib/ammo";
import { noteAmmo } from "@/lib/ammoStore";
import { getBoost } from "@/lib/boostStore";
import { announce } from "@/lib/liveServer";
import { identifyPlayer, NO_STORE, refuse, refuseTurn } from "@/lib/player";
import { attackCountry, getCountryWait } from "@/lib/voteStore";

const code = z.string().trim().min(2).max(3);
const bodySchema = z.object({
  countryCode: code,
  targetCode: code,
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
  const countryWait = await getCountryWait(country.code);
  // Before anything is used up: neither their own turn nor a faster pace is lost.
  if (countryWait) {
    return refuse(429, "Your country has used its 8 attacks this minute. Your turn is next.", {
      nextAt: countryWait,
    });
  }
  const boost = await getBoost(player.ownerKey);
  const result = await attackCountry({
    ...player,
    targetCode: target.code,
    boostPace: boost?.pace ?? null,
  });
  if ("error" in result) {
    return refuseTurn(
      result,
      player.isShared
        ? "Someone on your internet connection just attacked. You share one turn."
        : "Too soon. Even the fast ones have to wait.",
    );
  }
  const { ammo } = parsed.data;
  const attack = { ...result.attack, ammo };
  await noteAmmo(attack.number, ammo);
  announce({ attacks: [attack] });
  return NextResponse.json(
    { ...result, attack, boost },
    { headers: NO_STORE },
  );
}
