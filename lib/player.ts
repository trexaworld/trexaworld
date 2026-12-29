import { NextResponse, type NextRequest } from "next/server";

import { getCountryByIso2 } from "@/data/countries";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import { isBehindCloudflare } from "@/lib/cloudflare";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getPlayer } from "@/lib/nicknameStore";
import { safeCache } from "@/lib/redis";

/** How long the first nickname to play on a connection has it to itself. */
const CONNECTION_IS_TAKEN_SECONDS = 60 * 60;

export const NO_STORE = { "Cache-Control": "no-store" };
export const DESK_IS_DOWN = "Too much anger at once. Try again in a moment.";

export function refuse(status: number, error: string, extra = {}) {
  return NextResponse.json({ error, ...extra }, { status, headers: NO_STORE });
}

/**
 * Where the visitor connects from. Vercel (or Cloudflare in front of it)
 * overwrites these headers, so they cannot be faked from the page. Undefined during development and in the few places
 * that are not on the map.
 */
export function locateVisitor(request: NextRequest) {
  // Only a local preview may pretend; on Vercel the connection decides.
  const pretend = process.env.VERCEL ? undefined : process.env.LOCAL_COUNTRY;
  const { headers } = request;
  const located = isBehindCloudflare(headers)
    ? headers.get("cf-ipcountry")
    : headers.get("x-vercel-ip-country");
  return getCountryByIso2(located ?? pretend ?? "");
}

/**
 * Who is playing, or the answer that says why nobody is. The wait is per
 * nickname and per game, so a second device brings no second turn and a
 * complaint never costs a turn in the war.
 */
export async function identifyPlayer(
  request: NextRequest,
  game: "war" | "complaint",
  countryCode: string,
) {
  const located = locateVisitor(request)?.code ?? null;
  const [identity, player] = await Promise.all([
    detectNetworkIdentity(request),
    getPlayer(request).catch(() => undefined),
  ]);
  if (player === undefined) return refuse(503, DESK_IS_DOWN);
  if (player === null) {
    return refuse(401, "Pick a nickname first.", { code: NICKNAME_NEEDED });
  }
  // A nickname made elsewhere must not bring this connection a second turn.
  const owner = `player:${player.ownerKey}`;
  const holder = await safeCache.claim(
    `connection:${identity.voterKey}`,
    owner,
    CONNECTION_IS_TAKEN_SECONDS,
  );
  if (holder !== owner) {
    return refuse(409, "One nickname per connection. Another one is playing on yours.");
  }
  return {
    name: player.name,
    ownerKey: player.ownerKey,
    isShared: player.isShared === true,
    countryCode,
    // Anyone may play for another country, but never in secret.
    originCode: located === countryCode ? null : located,
    voterKey: `${game}:${player.ownerKey}`,
    attackKey: `war:${player.ownerKey}`,
    networkKey: `${game}:${identity.voterKey}`,
  };
}

export function refuseTurn(
  result: { error: "waiting" | "network"; nextAt: string } | { error: "unavailable" },
  waitText: string,
) {
  if (result.error === "unavailable") return refuse(503, DESK_IS_DOWN);
  return refuse(
    429,
    result.error === "network"
      ? "Your whole network is at it. Wait for the next round."
      : waitText,
    { nextAt: result.nextAt },
  );
}
