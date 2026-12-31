"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/components/LanguageProvider";
import { playReady } from "@/lib/sound";

const BRAND = "Misanthropic";

/**
 * Says when the wait is over: in the tab's title for whoever went elsewhere, and
 * with a short buzz on phones that can.
 */
export function useReadyAlert(nextAttackAt: string | null) {
  const t = useT();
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
      playReady();
      return;
    }
    const usual = document.title;
    document.title = `${t("Attack ready!")} · ${BRAND}`;
    const restore = () => {
      document.title = usual;
      document.removeEventListener("visibilitychange", restore);
    };
    document.addEventListener("visibilitychange", restore);
    return restore;
  }, [nextAttackAt, t]);
}
