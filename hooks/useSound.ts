"use client";

import { useEffect, useSyncExternalStore } from "react";

import type { AttackStream } from "@/lib/attackStream";
import { isSoundOn, playStrike, subscribeSound, wakeSound } from "@/lib/sound";

const off = () => false;

export function useIsSoundOn() {
  return useSyncExternalStore(subscribeSound, isSoundOn, off);
}

/** Attacks are heard while the globe is in view; the visitor's own always. */
export function useWarSounds(attackStream: AttackStream, isCovered: boolean) {
  useEffect(
    () =>
      attackStream.onStrike(({ isOwn, ammo }) => {
        if (isOwn || !isCovered) playStrike(isOwn, ammo);
      }),
    [attackStream, isCovered],
  );

  // Whoever turned it on last time hears it from their first tap. A phone also
  // silences it for a call or another app, so every tap makes sure.
  useEffect(() => {
    window.addEventListener("pointerup", wakeSound, { passive: true });
    return () => window.removeEventListener("pointerup", wakeSound);
  }, []);
}
