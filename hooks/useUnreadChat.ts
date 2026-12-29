"use client";

import { useCallback, useEffect, useState } from "react";

import type { ChatMessage } from "@/lib/chatStore";

const SEEN_KEY = "ms_chat_seen_v1";

/** Whether somebody wrote since this visitor last had the chat open. */
export function useUnreadChat(latest: readonly ChatMessage[] | null) {
  const [seenSeq, setSeenSeq] = useState(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = Number(window.localStorage.getItem(SEEN_KEY));
        if (saved > 0) setSeenSeq((current) => Math.max(current, saved));
      } catch {
        // Storage blocked: the dot comes back next time.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const markSeen = useCallback((seq: number) => {
    setSeenSeq((current) => Math.max(current, seq));
    try {
      window.localStorage.setItem(SEEN_KEY, String(seq));
    } catch {
      // Same as above.
    }
  }, []);

  return { hasNewChat: (latest?.at(-1)?.seq ?? 0) > seenSeq, markSeen };
}
