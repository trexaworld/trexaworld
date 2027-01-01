import { VERSION } from "@/lib/version";

const FIRST_PAUSE_MS = 800;
const LONGEST_PAUSE_MS = 5_000;
const RELOADED_KEY = "ms_reloaded_v1";

/** The site was renewed while this page was open, and its old parts are gone. */
async function getNewSite(): Promise<void> {
  if (!VERSION) return;
  try {
    const response = await fetch("/api/votes", { cache: "no-store" });
    const { version } = (await response.json()) as { version?: string };
    if (!version || version === VERSION) return;
    // Once per version, so a page that stays old never goes round in circles.
    if (window.sessionStorage.getItem(RELOADED_KEY) === version) return;
    window.sessionStorage.setItem(RELOADED_KEY, version);
    window.location.reload();
  } catch {
    // Offline: the next try will tell.
  }
}

/**
 * A part of the page that comes later. Without this, one that gets lost on the
 * way takes the whole page down with it.
 */
export function keepTrying<T>(load: () => Promise<T>): () => Promise<T> {
  return async () => {
    for (let tries = 1; ; tries += 1) {
      try {
        return await load();
      } catch {
        if (tries === 2) await getNewSite();
        const pause = Math.min(LONGEST_PAUSE_MS, FIRST_PAUSE_MS * 2 ** (tries - 1));
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    }
  };
}
