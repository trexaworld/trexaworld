import { TURNSTILE_SITE_KEY } from "@/lib/brand";
import type { HumanFailure } from "@/lib/humanFailures";

/** The page's side of the bot check. Most people never see any of it. */
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Without a person having to do anything, it takes a second or two. */
const SILENT_MS = 20_000;
/** How long somebody who pressed the button looks at nothing. */
const PATIENCE_MS = 4_000;
/** What is left of the early check when they press. */
const GRACE_MS = 1_500;
const SHOWN_MS = 60_000;
/** Whoever still taps the attack button when the box comes up does not mean no. */
const STRAY_TAPS_MS = 1_500;
const LOAD_MS = 10_000;
/** Why the last check came to nothing. */
let failure: HumanFailure = "error";
const REQUEST_MS = 10_000;
/** A pass is good for half an hour. */
const RENEW_MS = 27 * 60 * 1_000;
const SETTLE_MS = 1_500;
/** When the pass of this browser is due, for the next page that is opened. */
const RENEW_AT_KEY = "ms_human_renew_v1";

interface Turnstile {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let note = "";
/** What to say above the box, in the visitor's language. */
export function explainCheck(text: string) {
  note = text;
}

let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("empty"));
    script.onerror = () => reject(new Error("blocked"));
    window.setTimeout(() => reject(new Error("slow")), LOAD_MS);
    document.head.append(script);
  }).catch((error) => {
    // The next attack may try again.
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * Quietly it never asks for anything. Otherwise somebody is waiting: when
 * nothing happens for a few seconds, which some in-app browsers are known for,
 * the box itself appears and one tap settles it.
 */
function askCloudflare(
  turnstile: Turnstile,
  isQuiet: boolean,
  signal: AbortSignal | undefined,
): Promise<string | null> {
  return new Promise((resolve) => {
    const cover = document.createElement("div");
    cover.className = "human-check";
    document.body.append(cover);
    let id = "";
    let timer = 0;
    let isDone = false;
    let askedAt = 0;
    const clear = () => {
      window.clearTimeout(timer);
      if (id) turnstile.remove(id);
      id = "";
      cover.replaceChildren();
    };
    const finish = (token: string | null, why: HumanFailure = "error") => {
      if (isDone) return;
      isDone = true;
      if (!token) failure = why;
      clear();
      cover.remove();
      signal?.removeEventListener("abort", stop);
      resolve(token);
    };
    const stop = () => finish(null);
    signal?.addEventListener("abort", stop);
    // Tapping beside the box means no.
    cover.addEventListener("click", (event) => {
      if (event.target !== cover || Date.now() - askedAt < STRAY_TAPS_MS) return;
      finish(null, "closed");
    });
    const ask = () => {
      askedAt = Date.now();
      cover.dataset.asking = "";
      const text = document.createElement("p");
      text.textContent = note;
      cover.prepend(text);
    };
    const start = (isShown: boolean) => {
      if (isDone) return;
      clear();
      const box = document.createElement("div");
      cover.append(box);
      let isOver = false;
      const fail = (why: HumanFailure = "error") => {
        // A box that was taken away may still have something to say.
        if (isOver) return;
        isOver = true;
        if (isQuiet || isShown) finish(null, why);
        else start(true);
      };
      const limit = isQuiet ? SILENT_MS : isShown ? SHOWN_MS : PATIENCE_MS;
      timer = window.setTimeout(fail, limit, "timeout");
      if (isShown) ask();
      id = turnstile.render(box, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: isShown ? "always" : "interaction-only",
        language: document.documentElement.lang || "auto",
        callback: (token: string) => finish(token),
        "error-callback": () => {
          // Not from inside its own callback.
          window.setTimeout(fail);
          return true;
        },
        "unsupported-callback": () => finish(null, "unsupported"),
        "before-interactive-callback": () => {
          // They have not asked for anything yet: later, when they attack.
          if (isQuiet) return finish(null);
          window.clearTimeout(timer);
          timer = window.setTimeout(() => finish(null, "timeout"), SHOWN_MS);
          if (!isShown) ask();
        },
      });
    };
    if (signal?.aborted) finish(null);
    else start(false);
  });
}

/** So a check that turns real people away does not go unnoticed. Only the reason is sent. */
function report(why: HumanFailure) {
  void fetch("/api/human", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ failure: why }),
    keepalive: true,
  }).catch(() => undefined);
}

async function prove(isQuiet: boolean, signal?: AbortSignal): Promise<boolean> {
  try {
    const turnstile = await loadTurnstile().catch((error) => {
      if (!isQuiet && !signal?.aborted) report("blocked");
      throw error;
    });
    const token = await askCloudflare(turnstile, isQuiet, signal);
    if (!token) {
      if (!isQuiet && !signal?.aborted) report(failure);
      return false;
    }
    const response = await fetch("/api/human", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(REQUEST_MS),
    });
    if (response.ok) {
      renewInTime();
      try {
        window.localStorage.setItem(RENEW_AT_KEY, String(Date.now() + RENEW_MS));
      } catch {
        // See keepHumanPass.
      }
    }
    return response.ok;
  } catch {
    return false;
  }
}

let renewal = 0;
/** The pass has run out, or belongs to the connection they had before. */
let isStale = false;
let isWatching = false;

/** Does it over as soon as they are looking: before that it may never finish. */
function renewWhenSeen() {
  if (!isStale || document.visibilityState !== "visible" || !navigator.onLine) return;
  isStale = false;
  void proveHumanEarly();
}

/** From Wi-Fi to mobile data, or back: the new address settles first. */
function renewSoon() {
  isStale = true;
  window.clearTimeout(renewal);
  renewal = window.setTimeout(renewWhenSeen, SETTLE_MS);
}

/** Somebody who stays, or comes back to an open page, never waits for it again. */
function renewInTime(inMs = RENEW_MS) {
  isStale = false;
  window.clearTimeout(renewal);
  renewal = window.setTimeout(() => {
    isStale = true;
    renewWhenSeen();
  }, inMs);
  if (isWatching) return;
  isWatching = true;
  document.addEventListener("visibilitychange", renewWhenSeen);
  window.addEventListener("online", renewSoon);
}

/** For a page opened with a pass from before, which may have minutes left. */
export function keepHumanPass() {
  let left = RENEW_MS;
  try {
    const renewAt = Number(window.localStorage.getItem(RENEW_AT_KEY));
    if (renewAt) left = Math.min(RENEW_MS, Math.max(SETTLE_MS, renewAt - Date.now()));
  } catch {
    // Private mode: at worst they wait for the check once.
  }
  renewInTime(left);
}

let early: Promise<boolean> | null = null;
let running: Promise<boolean> | null = null;

/**
 * The same, before anybody attacks: it can take ten seconds, and nobody should
 * spend those looking at a button. Gives up rather than ask for anything.
 */
export function proveHumanEarly(): Promise<boolean> {
  if (running) return running;
  early ??= prove(true).finally(() => {
    early = null;
  });
  return early;
}

/** Whichever is through first counts; the other one is called off. */
async function proveNow(): Promise<boolean> {
  const pending = early;
  if (!pending) return prove(false);
  const grace = new Promise<null>((resolve) => window.setTimeout(resolve, GRACE_MS, null));
  const soon = await Promise.race([pending, grace]);
  if (soon) return true;
  if (soon === false) return prove(false);
  const loud = new AbortController();
  return new Promise((resolve) => {
    void pending.then((isHuman) => {
      if (!isHuman) return;
      loud.abort();
      resolve(true);
    });
    void prove(false, loud.signal).then((isHuman) => {
      if (!loud.signal.aborted) resolve(isHuman);
    });
  });
}

/** True once the server believes that a person is here. */
export function proveHuman(): Promise<boolean> {
  running ??= proveNow().finally(() => {
    running = null;
  });
  return running;
}
