import { NextResponse, type NextRequest } from "next/server";

import { getCountryByIso2 } from "@/data/countries";
import { HUMAN_NEEDED, NICKNAME_NEEDED } from "@/lib/chatLimits";
import { isBehindCloudflare } from "@/lib/cloudflare";
import { checkConnection, isOneMachine } from "@/lib/connection";
import { isHostingNetwork } from "@/lib/hosting";
import { hasHumanPass } from "@/lib/humanPass";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getPlayer } from "@/lib/nicknameStore";
import { getRound } from "@/lib/rounds";

export const NO_STORE = { "Cache-Control": "no-store" };
export const DESK_IS_DOWN = "Too much anger at once. Try again in a moment.";

export const ROUND_IS_SPENT =
  "You've made your 15 attacks this hour. Come back for the next round.";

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
  return getCountryByIso2(readLocation(request) ?? pretend ?? "");
}

function readLocation({ headers }: NextRequest) {
  return isBehindCloudflare(headers)
    ? headers.get("cf-ipcountry")
    : headers.get("x-vercel-ip-country");
}

const HIDDEN_LOCATION = "Your connection hides where you are. Turn off Tor or your proxy to play.";

/**
 * Tor ("T1") and networks nobody can place ("XX"): there one person gets a new
 * address whenever they like, so one connection, one nickname means nothing.
 */
function isHiding(request: NextRequest): boolean {
  return ["", "T1", "XX"].includes(readLocation(request)?.trim().toUpperCase() ?? "");
}

const ON_VPN = "You seem to be on a VPN. Turn it off to play.";

/** The visitor's network number. A rule at Cloudflare writes its header anew. */
function readNetwork({ headers }: NextRequest) {
  return isBehindCloudflare(headers)
    ? headers.get("x-visitor-asn")
    : headers.get("x-vercel-ip-as-number");
}

/** Why somebody may watch but not play, or null. */
export function whyBlocked(request: NextRequest): string | null {
  if (!process.env.VERCEL) return null;
  if (isHiding(request)) return HIDDEN_LOCATION;
  return isHostingNetwork(readNetwork(request), request.headers.get("user-agent")) ? ON_VPN : null;
}

/**
 * Who is playing, or the answer that says why nobody is. The wait is per
 * nickname, so a second device brings no second turn.
 */
export async function identifyPlayer(
  request: NextRequest,
  countryCode: string,
) {
  const blocked = whyBlocked(request);
  if (blocked) return refuse(403, blocked);
  const located = locateVisitor(request)?.code ?? null;
  const [identity, player] = await Promise.all([
    detectNetworkIdentity(request),
    getPlayer(request).catch(() => undefined),
  ]);
  if (player === undefined) return refuse(503, DESK_IS_DOWN);
  if (player === null) {
    return refuse(401, "Pick a nickname first.", { code: NICKNAME_NEEDED });
  }
  if (!hasHumanPass(request, identity.voterKey)) {
    return refuse(403, "Couldn't tell you from a bot. Try again.", { code: HUMAN_NEEDED });
  }
  const browser = request.headers.get("user-agent");
  const standing = await isOneMachine(browser, countryCode, identity.voterKey)
    .then((isOne) => (isOne ? "crowded" : checkConnection(player, identity)))
    .catch((error) => {
      console.error("[connection]", error);
      return null;
    });
  if (standing === null) return refuse(503, DESK_IS_DOWN);
  if (standing === "taken") {
    return refuse(409, "One nickname per connection. Another one is playing on yours.");
  }
  if (standing === "crowded") {
    return refuse(429, "Too many players from one place. Bots are not allowed.");
  }
  return {
    name: player.name,
    ownerKey: player.ownerKey,
    isShared: player.isShared === true,
    countryCode,
    // Anyone may play for another country, but never in secret.
    originCode: located === countryCode ? null : located,
    voterKey: `war:${player.ownerKey}`,
    connectionKey: identity.voterKey,
  };
}

export function refuseTurn(
  result: { error: "waiting" | "network"; nextAt: string } | { error: "unavailable" },
  waitText: string,
) {
  if (result.error === "unavailable") return refuse(503, DESK_IS_DOWN);
  return result.error === "network"
    ? refuse(429, ROUND_IS_SPENT, { nextAt: getRound().endsAt })
    : refuse(429, waitText, { nextAt: result.nextAt });
}
