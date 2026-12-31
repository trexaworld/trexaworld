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

export function useOwnCode(nickname: string | null) {
  useEffect(() => {
    if (nickname) void prepareOwnCode(nickname);
  }, [nickname]);
}
