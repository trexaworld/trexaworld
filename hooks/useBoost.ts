"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { BOOST_MINUTES, BOOST_PACE_SECONDS, type Boost } from "@/lib/boost";
import { COOLDOWN_SECONDS } from "@/lib/complaints";

/** How fast a comment makes them right now. */
export function useBoost() {
  const [until, setUntil] = useState<number | null>(null);
  const [pace, setPace] = useState(BOOST_PACE_SECONDS);
  useEffect(() => {
    if (until === null) return;
    const timer = window.setTimeout(() => setUntil(null), Math.max(0, until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [until]);

  const receiveBoost = useCallback((boost: Boost | null | undefined) => {
    if (!boost) return;
    setUntil(Date.now() + boost.secondsLeft * 1_000);
    setPace(boost.pace);
  }, []);
  const boostEndsAt = useMemo(
    () => (until === null ? null : new Date(until).toISOString()),
    [until],
  );
  return { boostPace: until === null ? null : pace, boostEndsAt, receiveBoost };
}

/** Says so when they are back to the usual wait, and how to be fast again. */
export function useBoostOver(boostPace: number | null, onSpeedUp: () => void) {
  const t = useT();
  const wasFast = useRef(false);
  useEffect(() => {
    const isOver = wasFast.current && boostPace === null;
    wasFast.current = boostPace !== null;
    if (!isOver) return;
    toast(t("Speed-up over"), {
      id: "boost",
      icon: "⚡",
      description: t("Every {seconds} seconds instead of {usual}, for {minutes} minutes", {
        seconds: BOOST_PACE_SECONDS,
        usual: COOLDOWN_SECONDS,
        minutes: BOOST_MINUTES,
      }),
      duration: 12_000,
      action: { label: t("Speed up"), onClick: onSpeedUp },
    });
  }, [boostPace, onSpeedUp, t]);
}

const SPEED_HINT_KEY = "ms_speed_hint_v1";
/** Whoever keeps playing at the usual pace hears of it again, but not at every attack. */
const SPEED_HINT_AGAIN_MS = 10 * 60_000;
/** Right after the first hit has landed: most who leave do so in this wait. */
const SPEED_HINT_MS = 4_000;
/** Less than this left is not worth a message. */
const WORTH_IT_MS = 8_000;

/** Every ten minutes at most, early in a wait: how to make it shorter. */
export function useSpeedHint(nextAttackAt: string | null, canSpeedUp: boolean, onSpeedUp: () => void) {
  const t = useT();
  useEffect(() => {
    if (!nextAttackAt || !canSpeedUp) return;
    let timer = 0;
    const say = () => {
      if (document.visibilityState !== "visible") return;
      // The crown they just won comes first.
      if (document.querySelector(".moment-pop")) {
        timer = window.setTimeout(say, 400);
        return;
      }
      if (Date.parse(nextAttackAt) - Date.now() < WORTH_IT_MS) return;
      // Never over other news: the next wait will do.
      if (document.querySelector("[data-sonner-toast][data-visible=true]")) return;
      try {
        const shownAt = Number(window.localStorage.getItem(SPEED_HINT_KEY)) || 0;
        if (Date.now() - shownAt < SPEED_HINT_AGAIN_MS) return;
        window.localStorage.setItem(SPEED_HINT_KEY, String(Date.now()));
      } catch {
        return;
      }
      toast(t("Attack faster"), {
        id: "boost",
        icon: "⚡",
        description: t("Every {seconds} seconds instead of {usual}, for {minutes} minutes", {
          seconds: BOOST_PACE_SECONDS,
          usual: COOLDOWN_SECONDS,
          minutes: BOOST_MINUTES,
        }),
        duration: 14_000,
        action: { label: t("Speed up"), onClick: onSpeedUp },
      });
    };
    timer = window.setTimeout(say, SPEED_HINT_MS);
    return () => window.clearTimeout(timer);
  }, [canSpeedUp, nextAttackAt, onSpeedUp, t]);
}
