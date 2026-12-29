import { after } from "next/server";

import type { ChatMessage } from "@/lib/chatStore";
import type { VoteEvent } from "@/lib/voteStore";
import type { Attack } from "@/lib/war";

const LIVE_URL = process.env.NEXT_PUBLIC_LIVE_URL?.trim() ?? "";
const LIVE_SECRET = process.env.LIVE_SECRET?.trim() ?? "";
const TIMEOUT_MS = 4_000;
/** The first page waits for this one, so it gives up quickly. */
const ONLINE_TIMEOUT_MS = 500;
const ONLINE_CACHE_MS = 20_000;

/** What just happened, for every open page at once. */
export interface LiveNews {
  attacks?: Attack[];
  complaints?: VoteEvent[];
  chat?: ChatMessage[];
}

function callLive(path: string, init?: RequestInit, timeoutMs = TIMEOUT_MS) {
  return fetch(`${LIVE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${LIVE_SECRET}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/** Never holds up the answer; news that gets lost arrives with the next totals. */
export function announce(news: LiveNews) {
  if (!LIVE_URL || !LIVE_SECRET) return;
  after(async () => {
    try {
      const response = await callLive("/push", {
        method: "POST",
        body: JSON.stringify(news),
      });
      if (!response.ok) console.error("[live] Not announced:", response.status);
    } catch (error) {
      console.error("[live] Not announced:", error);
    }
  });
}

let online: { count: number | null; expiresAt: number } = {
  count: null,
  expiresAt: 0,
};

/** Null when pages report themselves instead of keeping a live line open. */
export async function countLiveVisitors(): Promise<number | null> {
  if (!LIVE_URL || !LIVE_SECRET) return null;
  if (online.expiresAt > Date.now()) return online.count;
  const count = await callLive("/online", undefined, ONLINE_TIMEOUT_MS)
    .then(async (response) => (response.ok ? Number(await response.json()) : null))
    .catch(() => null);
  online = { count, expiresAt: Date.now() + ONLINE_CACHE_MS };
  return count;
}
