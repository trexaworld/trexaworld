"use client";

import { useEffect } from "react";

import { VERSION } from "@/lib/version";

/** Long enough that a new page interrupts nothing. */
const AWAY_MS = 5 * 60_000;

/** Somebody is in the middle of something. */
const isBusy = () =>
  document.querySelector('.sheet[data-open="true"], .human-check') !== null ||
  document.activeElement instanceof HTMLInputElement;

/** Whoever comes back to a page that was left open gets the newest site, not last night's. */
export function useFreshPage() {
  useEffect(() => {
    if (!VERSION) return;
    let leftAt: number | null = null;
    let hasTouched = false;
    const handleTouch = () => {
      hasTouched = true;
    };
    const handleChange = async () => {
      if (document.visibilityState !== "visible") {
        leftAt = Date.now();
        return;
      }
      const wasAway = leftAt !== null && Date.now() - leftAt >= AWAY_MS;
      leftAt = null;
      if (!wasAway) return;
      hasTouched = false;
      try {
        const response = await fetch("/api/votes");
        const { version } = (await response.json()) as { version?: string };
        if (!version || version === VERSION || hasTouched || isBusy()) return;
        window.location.reload();
      } catch {
        // Offline: the page they have is better than none.
      }
    };
    document.addEventListener("visibilitychange", handleChange);
    window.addEventListener("pointerdown", handleTouch, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", handleChange);
      window.removeEventListener("pointerdown", handleTouch);
    };
  }, []);
}
