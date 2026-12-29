import { TURNSTILE_SITE_KEY } from "@/lib/brand";

/** The page's side of the bot check. Most people never see any of it. */
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Without a person having to do anything, it takes a second or two. */
const SILENT_MS = 20_000;

interface Turnstile {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("empty"));
    script.onerror = () => reject(new Error("blocked"));
    document.head.append(script);
  }).catch((error) => {
    // The next attack may try again.
    loading = null;
    throw error;
  });
  return loading;
}

function askCloudflare(turnstile: Turnstile): Promise<string | null> {
  return new Promise((resolve) => {
    const cover = document.createElement("div");
    cover.className = "human-check";
    const box = document.createElement("div");
    cover.append(box);
    document.body.append(cover);
    let id = "";
    const finish = (token: string | null) => {
      window.clearTimeout(timer);
      if (id) turnstile.remove(id);
      cover.remove();
      resolve(token);
    };
    const timer = window.setTimeout(() => finish(null), SILENT_MS);
    // Tapping beside the box means no.
    cover.addEventListener("click", (event) => {
      if (event.target === cover) finish(null);
    });
    id = turnstile.render(box, {
      sitekey: TURNSTILE_SITE_KEY,
      appearance: "interaction-only",
      language: document.documentElement.lang || "auto",
      callback: (token: string) => finish(token),
      "error-callback": () => {
        finish(null);
        return true;
      },
      "unsupported-callback": () => finish(null),
      "before-interactive-callback": () => {
        window.clearTimeout(timer);
        cover.dataset.asking = "";
      },
    });
  });
}

let running: Promise<boolean> | null = null;

/** True once the server believes that a person is here. */
export function proveHuman(): Promise<boolean> {
  running ??= loadTurnstile()
    .then(askCloudflare)
    .then(async (token) => {
      if (!token) return false;
      const response = await fetch("/api/human", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      return response.ok;
    })
    .catch(() => false)
    .finally(() => {
      running = null;
    });
  return running;
}
