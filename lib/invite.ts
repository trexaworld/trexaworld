import { INVITE_CODE } from "@/lib/boost";

/** In every link a player shares, so whoever comes counts for them. */
export const INVITE_PARAM = "d";
const INVITED_BY_KEY = "ms_invited_by_v1";
const OWN_KEY = "ms_invite_code_v1";
/** The server forgets a code after sixty days. */
const RENEW_MS = 20 * 24 * 60 * 60 * 1_000;

/** Kept in memory as well, for browsers without storage. */
let ownCode: string | null = null;
let invitedBy: string | null = null;

/** Takes the code out of the address, so it is not passed on by accident. */
export function noteInviter() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get(INVITE_PARAM);
  if (code === null) return;
  url.searchParams.delete(INVITE_PARAM);
  window.history.replaceState(window.history.state, "", url);
  if (!INVITE_CODE.test(code)) return;
  invitedBy = code;
  try {
    window.localStorage.setItem(INVITED_BY_KEY, code);
  } catch {
    // Private mode: it lasts as long as the page.
  }
}

export function getInviter(): string | null {
  try {
    return invitedBy ?? window.localStorage.getItem(INVITED_BY_KEY);
  } catch {
    return invitedBy;
  }
}

/** Only the first attack counts. */
export function forgetInviter() {
  invitedBy = null;
  try {
    window.localStorage.removeItem(INVITED_BY_KEY);
  } catch {
    // Nothing was stored either.
  }
}

/** Ahead of time: a phone opens X only straight after a tap. */
export async function prepareOwnCode(nickname: string) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(OWN_KEY) ?? "null");
    if (saved?.nickname === nickname && Date.now() - saved.at < RENEW_MS) {
      ownCode = saved.code;
      return;
    }
  } catch {
    // Asked for again.
  }
  try {
    const response = await fetch("/api/invite", { method: "POST" });
    if (!response.ok) return;
    const { code } = (await response.json()) as { code: string };
    ownCode = code;
    window.localStorage.setItem(OWN_KEY, JSON.stringify({ code, nickname, at: Date.now() }));
  } catch {
    // The link works without it, it just counts for nobody.
  }
}

/** The whole address of a page, with the player's own code. */
export function shareUrl(path = "/"): string {
  const url = new URL(path, window.location.origin);
  if (ownCode) url.searchParams.set(INVITE_PARAM, ownCode);
  return url.toString();
}
