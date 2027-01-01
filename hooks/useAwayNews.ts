"use client";

import { useEffect, useRef } from "react";

import type { CountryDefinition } from "@/data/countries";
import { realNow } from "@/lib/clock";
import { getRound, ROUND_MS, type RoundWinner } from "@/lib/rounds";
import type { WarTallies } from "@/lib/war";

const LEFT_KEY = "ms_left_v1";
/** A glance at another app is not being away. */
const AWAY_MS = 15 * 60_000;

interface Left {
  at: number;
  country: string;
  round: string;
  hits: number;
}

export interface AwayNews {
  /** Hits taken this hour that the visitor has not seen. */
  hits: number;
  hoursWon: number;
  /** Who took the last hour, when there is nothing to tell about their own side. */
  rival: string | null;
}

function readLeft(): Left | null {
  try {
    const left = JSON.parse(window.localStorage.getItem(LEFT_KEY) ?? "null") as Left | null;
    return left && Date.now() - left.at >= AWAY_MS ? left : null;
  } catch {
    return null;
  }
}

/** Tells whoever comes back, once, what happened to their country meanwhile. */
export function useAwayNews(
  home: CountryDefinition | null,
  war: WarTallies,
  winners: readonly RoundWinner[],
  isLoading: boolean,
  onNews: (news: AwayNews) => void,
) {
  const latest = useRef({ home, war });
  const left = useRef<Left | null>(null);
  /** What was on screen when they came back, which is old by then. */
  const staleWar = useRef<WarTallies | null>(null);

  useEffect(() => {
    left.current = readLeft();
    const handleChange = () => {
      const { home: country, war: tallies } = latest.current;
      if (document.visibilityState === "visible") {
        left.current = readLeft();
        staleWar.current = tallies;
        return;
      }
      if (!country) return;
      const now: Left = {
        at: Date.now(),
        country: country.code,
        round: getRound(realNow()).startsAt,
        hits: tallies[country.code]?.hits ?? 0,
      };
      try {
        window.localStorage.setItem(LEFT_KEY, JSON.stringify(now));
      } catch {
        // Private mode: no news then.
      }
    };
    document.addEventListener("visibilitychange", handleChange);
    return () => document.removeEventListener("visibilitychange", handleChange);
  }, []);

  useEffect(() => {
    latest.current = { home, war };
    const since = left.current;
    if (!since || !home || isLoading || war === staleWar.current) return;
    left.current = null;
    if (since.country !== home.code) return;
    const taken = war[home.code]?.hits ?? 0;
    const hits = since.round === getRound(realNow()).startsAt ? taken - since.hits : taken;
    // When they left is kept in the time of the device.
    const leftAt = since.at - (Date.now() - realNow());
    const missed = winners.filter(({ startsAt }) => Date.parse(startsAt) + ROUND_MS > leftAt);
    const hoursWon = missed.filter(({ countryCode }) => countryCode === home.code).length;
    const rival = hits > 0 || hoursWon > 0 ? null : (missed[0]?.countryCode ?? null);
    if (hits > 0 || hoursWon > 0 || rival) onNews({ hits, hoursWon, rival });
  }, [home, isLoading, onNews, war, winners]);
}
