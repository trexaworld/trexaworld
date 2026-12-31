"use client";

import { useEffect, type RefObject } from "react";

/** Something else is in front, or wants the key itself. */
function isTaken(isTabbing: boolean): boolean {
  if (document.querySelector('.sheet[data-open="true"], .human-check')) return true;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return false;
  // A button that was only clicked keeps the focus, but nobody means it any more.
  return isTabbing || active.isContentEditable || active.matches("input, textarea, select");
}

/** The space bar presses this button, wherever the mouse is. */
export function useSpaceKey(button: RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    // Whoever goes from button to button with the keyboard needs the key for those.
    let isTabbing = false;
    const handleDown = () => {
      isTabbing = false;
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") isTabbing = true;
      if (event.key !== " " || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTaken(isTabbing)) return;
      event.preventDefault();
      // Holding it down is one press.
      if (!event.repeat) button.current?.click();
    };
    window.addEventListener("pointerdown", handleDown, { passive: true, capture: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handleDown, { capture: true });
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [button]);
}
