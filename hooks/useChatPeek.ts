"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { ChatMessage } from "@/lib/chatStore";

const SEEN_KEY = "ms_chat_seen_v1";
/** An empty chat has nothing to pop up, but the opening still takes its time. */
const EMPTY_OPENING_MS = 8_000;

/**
 * Decides which messages pop up outside the chat: the latest few when the site
 * opens, and after that every new one.
 */
export function useChatPeek(latest: readonly ChatMessage[] | null) {
  /** The last message that popped up. Null until the opening is over. */
  const [peekedSeq, setPeekedSeq] = useState<number | null>(null);
  /** The last message the visitor saw in the chat itself. */
  const [seenSeq, setSeenSeq] = useState(0);
  const lastSeq = latest?.at(-1)?.seq ?? 0;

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
  const endPeek = useCallback(() => setPeekedSeq(lastSeq), [lastSeq]);

  const isOpening = peekedSeq === null;
  const isEmptyOpening = isOpening && latest?.length === 0;
  useEffect(() => {
    if (!isEmptyOpening) return;
    const timer = window.setTimeout(() => setPeekedSeq(0), EMPTY_OPENING_MS);
    return () => window.clearTimeout(timer);
  }, [isEmptyOpening]);
  const messages = useMemo(
    () =>
      latest?.filter(
        ({ seq }) => peekedSeq === null || seq > Math.max(peekedSeq, seenSeq),
      ) ?? [],
    [latest, peekedSeq, seenSeq],
  );

  return {
    messages,
    isOpening,
    hasPeek: latest !== null && (isOpening || messages.length > 0),
    hasNewChat: lastSeq > seenSeq,
    endPeek,
    markSeen,
  };
}
