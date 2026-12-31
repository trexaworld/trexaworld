"use client";

import { memo, useEffect, useRef } from "react";

import type { AttackStream } from "@/lib/attackStream";

/** As long as the missile flies, see lib/globe.ts. */
const FLIGHT_MS = 1_000;

/** The edges of the screen glow red when a missile lands on the visitor's country. */
function HurtFlashComponent({
  attackStream,
  homeCode,
}: {
  attackStream: AttackStream;
  homeCode: string | null;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!homeCode) return;
    const timers = new Set<number>();
    const stop = attackStream.onStrike(({ to }) => {
      if (to.code !== homeCode || document.visibilityState !== "visible") return;
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        // One glow at a time: many hits in a row must not flicker.
        if (ref.current?.getAnimations().length) return;
        ref.current?.animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }],
          { duration: 1_100, easing: "ease-out" },
        );
      }, FLIGHT_MS);
      timers.add(timer);
    });
    return () => {
      stop();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [attackStream, homeCode]);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="hurt-flash pointer-events-none fixed inset-0 z-[5] opacity-0"
    />
  );
}

export const HurtFlash = memo(HurtFlashComponent);
