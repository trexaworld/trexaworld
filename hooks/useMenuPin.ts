"use client";

import { useCallback, useEffect, useState } from "react";

const UNPINNED_KEY = "ms_menu_unpinned_v1";
/** How long the map is left alone before the menu comes back. */
const BACK_AFTER_MS = 700;

/**
 * Pinned, the menu always stays. Unpinned, it steps aside while a finger moves
 * the map and comes back by itself, so nobody can lose it.
 */
export function useMenuPin() {
  const [isPinned, setIsPinned] = useState(true);
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        if (window.localStorage.getItem(UNPINNED_KEY)) setIsPinned(false);
      } catch {
        // Storage blocked: it stays pinned.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!isMoving) return;
    // Counts from the last movement, never from a finger lifting: after a quick
    // flick that has already happened, and the menu would stay away for good.
    let timer = 0;
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIsMoving(false), BACK_AFTER_MS);
    };
    const handleMove = (event: PointerEvent) => {
      if (event.buttons > 0) wait();
    };
    wait();
    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", handleMove);
    };
  }, [isMoving]);

  const startMoving = useCallback(() => setIsMoving(true), []);
  const togglePin = useCallback(() => {
    const next = !isPinned;
    setIsPinned(next);
    try {
      if (next) window.localStorage.removeItem(UNPINNED_KEY);
      else window.localStorage.setItem(UNPINNED_KEY, "1");
    } catch {
      // Private mode: only for this visit.
    }
    return next;
  }, [isPinned]);

  return { isPinned, isAway: isMoving && !isPinned, startMoving, togglePin };
}
