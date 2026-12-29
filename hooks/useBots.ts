"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";

import { getCountryByCode } from "@/data/countries";
import type { AttackStream } from "@/lib/attackStream";
import { msToNextBot, recentBotAttacks } from "@/lib/bots";
import type { Attack } from "@/lib/war";

const NO_BOTS: Attack[] = [];

/** Real attacks with the labelled bots in between, newest first. For showing only. */
export function useBots(
  attacks: readonly Attack[],
  stream: AttackStream,
  isReady: boolean,
): readonly Attack[] {
  const [bots, setBots] = useState(NO_BOTS);

  const step = useEffectEvent((isFirst: boolean) => {
    if (document.visibilityState !== "visible") return;
    const next = recentBotAttacks(Date.now(), attacks);
    const newest = next[0];
    if (!isFirst && newest && newest.number !== bots[0]?.number) {
      const from = getCountryByCode(newest.countryCode);
      const to = getCountryByCode(newest.targetCode);
      if (from && to) stream.strike({ from, to, isOwn: false });
    }
    setBots(next);
  });

  useEffect(() => {
    if (!isReady) return;
    let timer = 0;
    const run = (isFirst: boolean) => {
      step(isFirst);
      timer = window.setTimeout(() => run(false), msToNextBot(Date.now()) + 20);
    };
    timer = window.setTimeout(() => run(true), 0);
    return () => window.clearTimeout(timer);
  }, [isReady]);

  return useMemo(
    () =>
      bots.length === 0
        ? attacks
        : [...attacks, ...bots].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
    [attacks, bots],
  );
}
