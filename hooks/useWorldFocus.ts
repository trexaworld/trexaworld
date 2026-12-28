"use client";

import { useCallback, useEffect, useState } from "react";

/** Counted from when the last messages have had their moment. */
const OPENING_MS = 900;
const IDLE_MS = 6_000;

/**
 * The opening shows everything, then the interface steps aside and only the
 * planet is left, like the controls of a full-screen video. A tap, a key or the
 * mouse brings it back until things go quiet again. Pinned, it always stays.
 */
export function useWorldFocus(isReady: boolean, isBusy: boolean, isPinned: boolean) {
  const [isOpened, setIsOpened] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [activity, setActivity] = useState(0);

  const reveal = useCallback(() => {
    setIsHidden(false);
    setActivity((count) => count + 1);
  }, []);
  const hide = useCallback(() => {
    setIsOpened(true);
    setIsHidden(true);
  }, []);
  const toggle = useCallback(() => {
    setIsHidden((hidden) => !hidden);
    setActivity((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!isReady || isBusy || isHidden) return;
    const timer = window.setTimeout(
      () => {
        setIsOpened(true);
        setIsHidden(true);
      },
      isOpened ? IDLE_MS : OPENING_MS,
    );
    return () => window.clearTimeout(timer);
  }, [activity, isBusy, isHidden, isOpened, isReady]);

  useEffect(() => {
    if (!isOpened) return;
    let lastMove = 0;
    // One update a second is plenty to keep the controls up.
    const keepUp = (event: Event) => {
      if (event.timeStamp - lastMove < 1_000) return;
      lastMove = event.timeStamp;
      reveal();
    };
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") keepUp(event);
    };
    window.addEventListener("pointermove", handleMove, { passive: true });
    // Someone reading back through the attacks is still here.
    window.addEventListener("scroll", keepUp, { capture: true, passive: true });
    window.addEventListener("keydown", reveal);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("scroll", keepUp, { capture: true });
      window.removeEventListener("keydown", reveal);
    };
  }, [isOpened, reveal]);

  return { isOpened, isWorldOnly: isHidden && !isBusy && !isPinned, reveal, hide, toggle };
}
