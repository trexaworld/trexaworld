/**
 * A comment whose writer went to X to post it. Kept in storage: inside another
 * app X can open in place of the site, which then starts over on the way back.
 */
export interface PendingComment {
  text: string;
  /** When X was opened. */
  at: number;
}

const KEY = "ms_comment_v1";
const LASTS_MS = 30 * 60_000;
/** Nobody posts faster than this. */
export const AWAY_MS = 4_000;

export function readPendingComment(): PendingComment | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as PendingComment | null;
    return saved && typeof saved.text === "string" && Date.now() - saved.at < LASTS_MS ? saved : null;
  } catch {
    return null;
  }
}

export function savePendingComment(pending: PendingComment | null) {
  try {
    if (pending) window.localStorage.setItem(KEY, JSON.stringify(pending));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Without storage it lasts as long as the page.
  }
}
