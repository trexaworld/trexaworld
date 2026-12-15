"use client";

import { useEffect, useState } from "react";

import { BrandLogo, BrandWordmark } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

const MIN_SPLASH_MS = 180;
const MAX_SPLASH_MS = 1_100;
const DISSOLVE_MS = 260;

export interface IntroSplashProps {
  ready?: boolean;
  onComplete: () => void;
}

/**
 * Pure-CSS, zero-flash splash rendered statically from SSR byte 0.
 * Holds only until the WebGL map finishes its first frame render (capped at 1.2s),
 * then performs a single 220ms opacity dissolve onto the already-painted map.
 */
export function IntroSplash({ ready = false, onComplete }: IntroSplashProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), MIN_SPLASH_MS);
    const maxTimer = window.setTimeout(() => setMaxElapsed(true), MAX_SPLASH_MS);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  const canDismiss = (ready && minElapsed) || maxElapsed;

  useEffect(() => {
    if (!canDismiss) return;
    const frame = requestAnimationFrame(() => {
      setExiting(true);
    });
    const doneTimer = window.setTimeout(onComplete, DISSOLVE_MS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(doneTimer);
    };
  }, [canDismiss, onComplete]);

  return (
    <div
      role="presentation"
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#DCE6F2] transition-opacity duration-200 ease-out select-none dark:bg-[#070B12]",
        exiting ? "opacity-0" : "opacity-100",
      )}
    >
      <div className="flex max-h-[60vh] max-w-[85vw] flex-col items-center justify-center px-6 text-center">
        <div className="flex items-center justify-center p-4">
          <BrandLogo
            size={80}
            className="h-16 w-16 max-h-[30vh] max-w-[60vw] text-[#1D1D1F] sm:h-20 sm:w-20 dark:text-[#F5F5F7]"
          />
        </div>

        <h1 className="mt-2 text-2xl sm:text-[26px]">
          <BrandWordmark />
        </h1>
      </div>
    </div>
  );
}

export default IntroSplash;
