"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { ANSWER_MINUTES, ANSWER_PACE_SECONDS, BOOST_MINUTES, type Boost } from "@/lib/boost";
import { HOLDER_COOLDOWN_SECONDS } from "@/lib/holder";
import { noteInviter, prepareOwnCode } from "@/lib/invite";

/** How fast an answer, or somebody they brought, makes them right now. */
export function useBoost() {
  const t = useT();
  const [until, setUntil] = useState<number | null>(null);
  const [pace, setPace] = useState(HOLDER_COOLDOWN_SECONDS);
  useEffect(noteInviter, []);
  useEffect(() => {
    if (until === null) return;
    const timer = window.setTimeout(() => setUntil(null), Math.max(0, until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [until]);

  const receiveBoost = useCallback(
    (boost: Boost | null | undefined) => {
      if (!boost) return;
      setUntil(Date.now() + boost.secondsLeft * 1_000);
      setPace(boost.pace);
      if (!boost.isNew) return;
      toast.success(t("Someone came through your link"), {
        id: "boost",
        description: t("You attack every {seconds} seconds for {minutes} minutes", {
          seconds: HOLDER_COOLDOWN_SECONDS,
          minutes: BOOST_MINUTES,
        }),
        duration: 10_000,
      });
    },
    [t],
  );
  const boostEndsAt = useMemo(
    () => (until === null ? null : new Date(until).toISOString()),
    [until],
  );
  return { boostPace: until === null ? null : pace, boostEndsAt, receiveBoost };
}

/** Says so when they are back to the usual wait, and how to be fast again. */
export function useBoostOver(boostPace: number | null, isHolder: boolean, onSpeedUp: () => void) {
  const t = useT();
  const wasFast = useRef(false);
  useEffect(() => {
    const isOver = wasFast.current && boostPace === null;
    wasFast.current = boostPace !== null;
    if (!isOver || isHolder) return;
    toast(t("Speed-up over"), {
      id: "boost",
      icon: "⚡",
      description: t("Every {seconds} seconds instead of 30, for {minutes} minutes", {
        seconds: ANSWER_PACE_SECONDS,
        minutes: ANSWER_MINUTES,
      }),
      duration: 12_000,
      action: { label: t("Speed up"), onClick: onSpeedUp },
    });
  }, [boostPace, isHolder, onSpeedUp, t]);
}

const SPEED_HINT_KEY = "ms_speed_hint_v1";
/** Whoever keeps playing at the usual pace hears of it again, but not at every attack. */
const SPEED_HINT_AGAIN_MS = 3_600_000;
/** Right after the first hit has landed: most who leave do so in this wait. */
const SPEED_HINT_MS = 4_000;
/** Less than this left is not worth a message. */
const WORTH_IT_MS = 8_000;

/** Once an hour at most, early in a wait: how to make it shorter. */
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
        description: t("Every {seconds} seconds instead of 30, for {minutes} minutes", {
          seconds: ANSWER_PACE_SECONDS,
          minutes: ANSWER_MINUTES,
        }),
        duration: 14_000,
        action: { label: t("Speed up"), onClick: onSpeedUp },
      });
    };
    timer = window.setTimeout(say, SPEED_HINT_MS);
    return () => window.clearTimeout(timer);
  }, [canSpeedUp, nextAttackAt, onSpeedUp, t]);
}

export function useOwnCode(nickname: string | null) {
  useEffect(() => {
    if (nickname) void prepareOwnCode(nickname);
  }, [nickname]);
}
