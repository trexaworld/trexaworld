"use client";

import type { LiveNews } from "@/lib/liveServer";
import type { ChatMessage } from "@/lib/chatStore";
import type { WorldSnapshot } from "@/lib/voteStore";

/** What everyone gets: the war, the complaints and the last few messages. */
export type SharedWorld = WorldSnapshot & { chat: ChatMessage[] };

export interface LiveMessage extends LiveNews {
  online?: number;
  /** Everything as the database has it. */
  world?: SharedWorld;
}

const LIVE_URL = (process.env.NEXT_PUBLIC_LIVE_URL?.trim() ?? "").replace(
  /^http/,
  "ws",
);
/** Without a live line pages ask for news on a timer. */
export const HAS_LIVE = LIVE_URL !== "";
/** The line speaks at least every 25 seconds; silence means it is dead. */
const SILENCE_MS = 40_000;
const HIDDEN_CLOSE_MS = 60_000;
const FIRST_RETRY_MS = 1_500;
const MAX_RETRY_MS = 20_000;

const listeners = new Set<(message: LiveMessage) => void>();
let live = false;

/** True while news arrives by itself, so nothing needs to be asked for. */
export const isLive = () => live;

export function onLive(listener: (message: LiveMessage) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Keeps one line open while the page is visible. Returns how to hang up. */
export function connectLive(visitorId: string, onOpen: () => void): () => void {
  if (!HAS_LIVE) return () => undefined;
  let socket: WebSocket | null = null;
  let retryMs = FIRST_RETRY_MS;
  let retryTimer = 0;
  let silenceTimer = 0;
  let hiddenTimer = 0;

  const hangUp = () => {
    live = false;
    window.clearTimeout(retryTimer);
    window.clearTimeout(silenceTimer);
    const old = socket;
    socket = null;
    old?.close();
  };
  const retry = () => {
    hangUp();
    // Spread out, so a crowd does not come back in the same second.
    retryTimer = window.setTimeout(open, retryMs * (0.5 + Math.random()));
    retryMs = Math.min(MAX_RETRY_MS, retryMs * 2);
  };
  const listenForSilence = () => {
    window.clearTimeout(silenceTimer);
    silenceTimer = window.setTimeout(retry, SILENCE_MS);
  };
  function open() {
    if (socket || document.visibilityState !== "visible") return;
    window.clearTimeout(retryTimer);
    const line = new WebSocket(`${LIVE_URL}/live?id=${visitorId}`);
    socket = line;
    listenForSilence();
    line.onmessage = ({ data }) => {
      if (socket !== line) return;
      listenForSilence();
      retryMs = FIRST_RETRY_MS;
      if (!live) {
        live = true;
        onOpen();
      }
      const message = JSON.parse(String(data)) as LiveMessage;
      listeners.forEach((listener) => listener(message));
    };
    line.onclose = () => {
      if (socket === line) retry();
    };
  }
  const handleVisibility = () => {
    window.clearTimeout(hiddenTimer);
    if (document.visibilityState === "visible") open();
    else hiddenTimer = window.setTimeout(hangUp, HIDDEN_CLOSE_MS);
  };

  open();
  document.addEventListener("visibilitychange", handleVisibility);
  window.addEventListener("pagehide", hangUp);
  window.addEventListener("pageshow", open);
  return () => {
    hangUp();
    window.clearTimeout(hiddenTimer);
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("pagehide", hangUp);
    window.removeEventListener("pageshow", open);
  };
}
