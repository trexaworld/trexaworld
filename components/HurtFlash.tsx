"use client";

import { memo, useEffect, useRef, useState } from "react";

import { AmmoIcon } from "@/components/AmmoIcon";
import { pictureOf, type Ammo } from "@/lib/ammo";
import type { AttackStream } from "@/lib/attackStream";

/** As long as the missile flies, see lib/globe.ts. */
const FLIGHT_MS = 1_000;
/** Funny once in a while, not in a hail of them. */
const SPLAT_GAP_MS = 6_000;

/**
 * The edges of the screen glow red when a missile lands on the visitor's
 * country. Anything softer hits the glass and slides off.
 */
function HurtFlashComponent({
  attackStream,
  homeCode,
}: {
  attackStream: AttackStream;
  homeCode: string | null;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [splat, setSplat] = useState<{ id: number; ammo: Ammo; left: number } | null>(null);
  useEffect(() => {
    if (!homeCode) return;
    const timers = new Set<number>();
    let nextSplatAt = 0;
    const stop = attackStream.onStrike(({ to, ammo }) => {
      if (to.code !== homeCode || document.visibilityState !== "visible") return;
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        const now = Date.now();
        if (ammo && pictureOf(ammo) >= 0 && now > nextSplatAt) {
          nextSplatAt = now + SPLAT_GAP_MS;
          setSplat({ id: now, ammo, left: 30 + Math.random() * 40 });
        }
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
    <>
      <div
        ref={ref}
        aria-hidden="true"
        className="hurt-flash pointer-events-none fixed inset-0 z-[5] opacity-0"
      />
      {splat ? (
        <span
          key={splat.id}
          aria-hidden="true"
          className="glass-splat"
          style={{ left: `${splat.left}%` }}
          onAnimationEnd={() => setSplat(null)}
        >
          <AmmoIcon ammo={splat.ammo} />
        </span>
      ) : null}
    </>
  );
}

export const HurtFlash = memo(HurtFlashComponent);
