"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const UNPINNED_KEY = "ms_menu_unpinned_v1";
/** How long the map is left alone before the menu comes back. */
const BACK_AFTER_MS = 1_000;

/**
 * Pinned, the menu always stays. Unpinned, it steps aside while a finger moves
 * the map and comes back by itself, so nobody can lose it. That is one attribute
 * on the page: rendering the whole page mid-swipe would make the map stutter.
 */
export function useMenuPin() {
  const [isPinned, setIsPinned] = useState(true);
  const startRef = useRef<() => void>(() => undefined);
  const showRef = useRef<() => void>(() => undefined);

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
    if (isPinned) return;
    const page = document.documentElement;
    const abort = new AbortController();
    const options = { signal: abort.signal, passive: true, capture: true };
    const fingers = new Set<number>();
    let isMoving = false;
    let timer = 0;
    const comeBack = () => {
      isMoving = false;
      delete page.dataset.moving;
    };
    // Never under a finger that rests, nor between two swipes.
    const wait = () => {
      window.clearTimeout(timer);
      if (isMoving && fingers.size === 0) {
        timer = window.setTimeout(comeBack, BACK_AFTER_MS);
      }
    };
    const handleDown = (event: PointerEvent) => {
      // The first finger down: whatever was still counted got lost on the way.
      if (event.isPrimary) fingers.clear();
      fingers.add(event.pointerId);
      wait();
    };
    const handleUp = (event: PointerEvent) => {
      fingers.delete(event.pointerId);
      wait();
    };
    window.addEventListener("pointerdown", handleDown, options);
    window.addEventListener("pointerup", handleUp, options);
    window.addEventListener("pointercancel", handleUp, options);
    // Leaving for another app can swallow the end of a touch.
    document.addEventListener(
      "visibilitychange",
      () => {
        fingers.clear();
        wait();
      },
      options,
    );
    showRef.current = () => {
      window.clearTimeout(timer);
      comeBack();
    };
    startRef.current = () => {
      isMoving = true;
      page.dataset.moving = "";
      wait();
    };
    return () => {
      abort.abort();
      window.clearTimeout(timer);
      startRef.current = () => undefined;
      showRef.current = () => undefined;
      comeBack();
    };
  }, [isPinned]);

  const startMoving = useCallback(() => startRef.current(), []);
  /** Right now, for whoever taps the sea to get it back. */
  const showMenu = useCallback(() => showRef.current(), []);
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

  return { isPinned, startMoving, showMenu, togglePin };
}
