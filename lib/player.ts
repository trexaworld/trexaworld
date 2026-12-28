import { NextResponse, type NextRequest } from "next/server";

import { getCountryByIso2 } from "@/data/countries";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getNickname } from "@/lib/nicknameStore";
import { hashVisitorToken, readVisitorToken } from "@/lib/visitor";

export const NO_STORE = { "Cache-Control": "no-store" };
export const DESK_IS_DOWN = "Too much anger at once. Try again in a moment.";

export function refuse(status: number, error: string, extra = {}) {
  return NextResponse.json({ error, ...extra }, { status, headers: NO_STORE });
}

/**
 * Where the visitor connects from. Vercel overwrites this header, so it cannot
 * be faked from the page. Undefined during development and in the few places
 * that are not on the map.
 */
export function locateVisitor(request: NextRequest) {
  // Only a local preview may pretend; on Vercel the connection decides.
  const pretend = process.env.VERCEL ? undefined : process.env.LOCAL_COUNTRY;
  return getCountryByIso2(
    request.headers.get("x-vercel-ip-country") ?? pretend ?? "",
  );
}

/**
 * Who is playing, or the answer that says why nobody is. The wait is
 * per person and per game, so one Wi-Fi can hold many players and a complaint
 * never costs a turn in the war.
 */
export async function identifyPlayer(
  request: NextRequest,
  game: "war" | "complaint",
  countryCode: string,
) {
  const located = locateVisitor(request)?.code ?? null;
  const token = readVisitorToken(request);
  const [identity, name] = await Promise.all([
    detectNetworkIdentity(request),
    getNickname(request).catch(() => undefined),
  ]);
  if (name === undefined) return refuse(503, DESK_IS_DOWN);
  if (name === null || !token) {
    return refuse(401, "Pick a nickname first.", { code: NICKNAME_NEEDED });
  }
  return {
    name,
    countryCode,
    // Anyone may play for another country, but never in secret.
    originCode: located === countryCode ? null : located,
    voterKey: `${game}:${hashVisitorToken(token)}`,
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
