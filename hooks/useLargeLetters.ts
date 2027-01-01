"use client";

import { useEffect, useState, type RefObject } from "react";

/** How high the clock and the line above it stand at the usual size. */
const USUAL_HEIGHT = 60;
const LARGE = 1.4;

/**
 * Whether the phone is set to far larger letters. No media query tells, so the
 * clock in the given box shows it: nothing but its letters makes it grow.
 */
export function useLargeLetters(box: RefObject<HTMLElement | null>): boolean {
  const [isLarge, setIsLarge] = useState(false);
  useEffect(() => {
    const clock = box.current?.querySelector("button");
    if (!clock) return;
    const observer = new ResizeObserver(() => {
      setIsLarge(clock.offsetHeight > USUAL_HEIGHT * LARGE);
    });
    observer.observe(clock);
    return () => observer.disconnect();
  }, [box]);
  return isLarge;
}
