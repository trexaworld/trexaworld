"use client";

import { useEffect, useRef, useState } from "react";

import type { CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import type { AttackStream } from "@/lib/attackStream";
import { playAlarm, playCrown } from "@/lib/sound";

export type WarMoment = { id: number } & (
  | { kind: "crown"; country: CountryDefinition; isHome: boolean; isTakenFromHome: boolean }
  | { kind: "lastMinute" }
);

const SHOWN_MS = 2_800;
/** The points of the visitor's own attack go first, see HitPop. */
const OWN_HIT_MS = 3_400;
/** Two neck and neck would otherwise fill the screen. */
const CROWN_GAP_MS = 20_000;
const LAST_MINUTE_MS = 60_000;

/** On screen with nothing over the globe. */
const isWatching = () =>
  document.visibilityState === "visible" &&
  document.querySelector("aside[data-open=true]") === null;

/** The turns of the war worth a word: a new leader, and the last minute. */
export function useWarMoments({
  ranked,
  homeCode,
  roundEndsAt,
  isOff,
  attackStream,
}: {
  /** Best first. */
  ranked: readonly RankedCountryItem[];
  homeCode: string | null;
  roundEndsAt: string | null;
  /** Still loading, or something bigger is on. */
  isOff: boolean;
  attackStream: AttackStream;
}): WarMoment | null {
  const [moment, setMoment] = useState<WarMoment | null>(null);
  const crown = useRef<{ round: string | null; code: string | null }>({ round: null, code: null });
  const lastCrownAt = useRef(0);
  const ownHitAt = useRef(0);

  const [first, second] = ranked;
  // While two share the lead it stays with whoever had it.
  const leader =
    first && first.votes > 0 && first.votes !== second?.votes ? first.country : null;

  useEffect(
    () =>
      attackStream.onStrike(({ isOwn }) => {
        if (isOwn) ownHitAt.current = Date.now();
      }),
    [attackStream],
  );

  useEffect(() => {
    if (isOff || !roundEndsAt) return;
    const before = crown.current;
    if (before.round !== roundEndsAt) {
      crown.current = { round: roundEndsAt, code: leader?.code ?? null };
      return;
    }
    if (!leader || leader.code === before.code) return;
    crown.current = { round: roundEndsAt, code: leader.code };
    const isHome = leader.code === homeCode;
    const isTakenFromHome = before.code !== null && before.code === homeCode;
    // The first points of an hour are no surprise, unless they are theirs.
    if (!isHome && before.code === null) return;
    const now = Date.now();
    if (!isHome && !isTakenFromHome && now - lastCrownAt.current < CROWN_GAP_MS) return;
    lastCrownAt.current = now;
    const wait = Math.max(0, ownHitAt.current + OWN_HIT_MS - now);
    window.setTimeout(() => {
      if (!isWatching()) return;
      setMoment({ id: now, kind: "crown", country: leader, isHome, isTakenFromHome });
      playCrown(!isTakenFromHome);
    }, wait);
  }, [homeCode, isOff, leader, roundEndsAt]);

  const isRunning = !isOff && first !== undefined && first.votes > 0;
  useEffect(() => {
    if (!isRunning || !roundEndsAt) return;
    const wait = Date.parse(roundEndsAt) - Date.now() - LAST_MINUTE_MS;
    // Whoever opens the page in it sees the clock glow already.
    if (!(wait > 0)) return;
    const timer = window.setTimeout(() => {
      if (!isWatching()) return;
      setMoment({ id: Date.now(), kind: "lastMinute" });
      playAlarm();
    }, wait);
    return () => window.clearTimeout(timer);
  }, [isRunning, roundEndsAt]);

  useEffect(() => {
    if (!moment) return;
    const timer = window.setTimeout(() => setMoment(null), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [moment]);

  return isOff ? null : moment;
}
