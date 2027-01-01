import { POST_ID } from "@/lib/brand";

/** The whole address of a page. */
export const shareUrl = (path = "/"): string =>
  new URL(path, window.location.origin).toString();

/** Opens X with a ready-made post. The visitor still presses Post. */
export function postOnX(text: string, path = "/") {
  const params = new URLSearchParams({
    // X takes a post that begins with a name for a reply, and shows it to few.
    text: text.startsWith("@") ? `⚔️ ${text}` : text,
    url: shareUrl(path),
  });
  window.open(
    `https://x.com/intent/post?${params}`,
    "_blank",
    "noopener,noreferrer",
  );
}

/** Opens X with a comment under our post. The visitor still presses Reply. */
export function commentOnX(text: string) {
  const params = new URLSearchParams({ in_reply_to: POST_ID, text });
  window.open(`https://x.com/intent/post?${params}`, "_blank", "noopener,noreferrer");
}

const ASKED_KEY = "ms_share_asked_v1";
const ASK_AGAIN_MS = 60 * 60 * 1_000;

/** Whether to suggest a post now. At most once an hour, so it stays welcome. */
export function mayAskToShare(): boolean {
  try {
    const askedAt = Number(window.localStorage.getItem(ASKED_KEY)) || 0;
    if (Date.now() - askedAt < ASK_AGAIN_MS) return false;
    window.localStorage.setItem(ASKED_KEY, String(Date.now()));
    return true;
  } catch {
    // It could not be remembered, and would come back on every attack.
    return false;
  }
}
