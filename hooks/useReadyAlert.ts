"use client";

import { useEffect, useRef } from "react";

const READY_TITLE = "Attack ready! · Misanthropic";

/**
 * Says when the wait is over: in the tab's title for whoever went elsewhere, and
 * with a short buzz on phones that can.
 */
export function useReadyAlert(nextAttackAt: string | null) {
  const wasWaiting = useRef(false);

  useEffect(() => {
    if (nextAttackAt) {
      wasWaiting.current = true;
      return;
    }
    if (!wasWaiting.current) return;
    wasWaiting.current = false;
    if (document.visibilityState === "visible") {
      navigator.vibrate?.(40);
      return;
    }
    const usual = document.title;
    document.title = READY_TITLE;
    const restore = () => {
      document.title = usual;
      document.removeEventListener("visibilitychange", restore);
    };
    document.addEventListener("visibilitychange", restore);
    return restore;
  }, [nextAttackAt]);
}
