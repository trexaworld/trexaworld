"use client";

import { useEffect, useState } from "react";

import type { CoinCharts, CoinStats } from "@/lib/coin";

const OPEN_POLL_MS = 12_000;
const IDLE_POLL_MS = 60_000;
const CHART_POLL_MS = 60_000;

/** Runs now, then on a timer, and again whenever the visitor comes back. */
function usePolling(url: string, everyMs: number, onData: (data: never) => void) {
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(url);
        const data = response.ok ? ((await response.json()) as never) : null;
        if (data && !cancelled) onData(data);
      } catch {
        // Offline for a moment: keep the last real numbers.
      }
    };
    void load();
    const timer = window.setInterval(load, everyMs);
    document.addEventListener("visibilitychange", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [everyMs, onData, url]);
}

export function useCoinStats(isOpen: boolean): CoinStats | null {
  const [stats, setStats] = useState<CoinStats | null>(null);
  const [onData] = useState(() => (data: { stats: CoinStats | null }) => {
    if (data.stats) setStats(data.stats);
  });
  usePolling("/api/coin", isOpen ? OPEN_POLL_MS : IDLE_POLL_MS, onData);
  return stats;
}

/** Every range at once, so switching between them never waits. */
export function useCoinCharts(isOpen: boolean): CoinCharts | null {
  const [charts, setCharts] = useState<CoinCharts | null>(null);
  const [onData] = useState(() => (data: { charts?: CoinCharts }) => {
    const { charts: latest } = data;
    // A side show never takes the war down with it.
    if (!latest) return;
    setCharts((previous) => ({
      "1D": latest["1D"] ?? previous?.["1D"] ?? null,
      "1W": latest["1W"] ?? previous?.["1W"] ?? null,
      "1M": latest["1M"] ?? previous?.["1M"] ?? null,
      "6M": latest["6M"] ?? previous?.["6M"] ?? null,
    }));
  });
  usePolling("/api/coin/chart", isOpen ? CHART_POLL_MS : 10 * CHART_POLL_MS, onData);
  return charts;
}
