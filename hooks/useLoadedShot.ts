"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { onLoadShot } from "@/lib/nextShot";

const KNOWN_KEY = "ms_loaded_v1";
/** The page redraws first, so the clock is seen to reach zero. */
const FIRE_MS = 120;

function readIsNew(): boolean {
  try {
    return window.localStorage.getItem(KNOWN_KEY) === null;
  } catch {
    return false;
  }
}

/**
 * A press during the wait loads the next shot, and it goes off once the wait is
 * over. One press is still one attack, and nobody waits any less for it.
 */
export function useLoadedShot(isWaiting: boolean, fire: (() => void) | null) {
  const [isLoaded, setIsLoaded] = useState(false);
  /** They have not found out yet that this works. */
  const [isNew, setIsNew] = useState(readIsNew);

  const shoot = useEffectEvent(() => {
    // Nobody attacks from a page they are not looking at.
    if (document.visibilityState !== "visible") return;
    setIsLoaded(false);
    fire?.();
  });

  useEffect(() => onLoadShot(() => setIsLoaded(true)), []);

  const isDue = isLoaded && !isWaiting;
  useEffect(() => {
    if (!isDue) return;
    const timer = window.setTimeout(() => shoot(), FIRE_MS);
    const handleChange = () => shoot();
    document.addEventListener("visibilitychange", handleChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleChange);
    };
  }, [isDue]);

  const toggle = () => {
    setIsLoaded((loaded) => !loaded);
    navigator.vibrate?.(15);
    if (!isNew) return;
    setIsNew(false);
    try {
      window.localStorage.setItem(KNOWN_KEY, "1");
    } catch {
      // Private mode: the hint comes back next time.
    }
  };
  return { isLoaded, isNew, toggle };
}
