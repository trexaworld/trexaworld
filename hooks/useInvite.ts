"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { BOOST_MINUTES, type Boost } from "@/lib/boost";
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
  return { boostPace: until === null ? null : pace, receiveBoost };
}

export function useOwnCode(nickname: string | null) {
  useEffect(() => {
    if (nickname) void prepareOwnCode(nickname);
  }, [nickname]);
}
