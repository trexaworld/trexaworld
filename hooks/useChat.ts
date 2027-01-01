"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { CHAT_GAP_SECONDS, NICKNAME_NEEDED } from "@/lib/chatLimits";
import type { ChatMessage } from "@/lib/chatStore";
import { ANSWER_LIMIT_MS } from "@/lib/inTime";
import { HAS_LIVE, isLive, onLive } from "@/lib/live";
import { subscribeToInserts } from "@/lib/supabaseClient";
import { maskName, maskText } from "@/lib/maskName";

const POLL_MS = 2_500;
/** With realtime on, polling only reconciles messages a moderator removed. */
const RECONCILE_MS = 15_000;
const MAX_MESSAGES = 100;

function mergeMessages(
  current: ChatMessage[],
  incoming: ChatMessage[],
): ChatMessage[] {
  const known = new Set(current.map((message) => message.id));
  const fresh = incoming.filter((message) => !known.has(message.id));
  if (fresh.length === 0) return current;
  return [...current, ...fresh]
    .sort((a, b) => a.seq - b.seq)
    .slice(-MAX_MESSAGES);
}

/** Talks to the network only while the chat is open and the tab is visible. */
export function useChat(open: boolean, onNicknameNeeded: () => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [readyAt, setReadyAt] = useState(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    // Load once up front, so the first visit to the chat is never empty.
    if (!open && hasLoadedRef.current) return;
    let cancelled = false;
    let isRealtime = false;
    let lastFetch = 0;

    const refresh = async () => {
      lastFetch = Date.now();
      try {
        const response = await fetch("/api/chat");
        if (cancelled || !response.ok) return;
        const data = (await response.json()) as { messages: ChatMessage[] };
        if (cancelled) return;
        hasLoadedRef.current = true;
        const lastSeq = data.messages.at(-1)?.seq ?? 0;
        // The server list wins (so removals apply), plus anything newer than it.
        setMessages((prev) =>
          mergeMessages(
            data.messages,
            prev.filter((message) => message.seq > lastSeq),
          ),
        );
        setIsLoaded(true);
      } catch {
        // Offline for a moment: keep what we have.
      }
    };

    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if ((isRealtime || isLive()) && Date.now() - lastFetch < RECONCILE_MS) return;
      void refresh();
    };

    void refresh();
    if (!open) {
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);

    if (HAS_LIVE) {
      const stopListening = onLive(({ chat }) => {
        if (chat) setMessages((prev) => mergeMessages(prev, chat));
      });
      return () => {
        cancelled = true;
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", tick);
        stopListening();
      };
    }

    const unsubscribe = subscribeToInserts({
      channelName: "misanthropic-chat",
      table: "chat_messages",
      onRow: (row) =>
        setMessages((prev) =>
          mergeMessages(prev, [
            {
              id: String(row.id),
              seq: Number(row.seq),
              name: maskName(String(row.author_name)),
              countryCode: row.country_code as string | null,
              body: maskText(String(row.body)),
              createdAt: String(row.created_at),
            },
          ]),
        ),
      onStatus: (isLive) => {
        isRealtime = isLive;
        // Catch up on anything said while the connection was opening.
        if (isLive) void refresh();
      },
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      unsubscribe();
    };
  }, [open]);

  const send = useCallback(
    async (input: {
      body: string;
      countryCode: string | null;
    }): Promise<boolean> => {
      setIsSending(true);
      setError(null);
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          // A request that hangs would keep the button locked for good.
          signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
        });
        const data = (await response.json()) as {
          message?: ChatMessage;
          error?: string;
          code?: string;
        };
        const { message } = data;
        if (!response.ok || !message) {
          if (data.code === NICKNAME_NEEDED) onNicknameNeeded();
          setError(data.error ?? "That didn't send. Try again.");
          return false;
        }
        setMessages((prev) => mergeMessages(prev, [message]));
        setReadyAt(Date.now() + CHAT_GAP_SECONDS * 1_000);
        return true;
      } catch {
        setError("That didn't send. Check your connection.");
        return false;
      } finally {
        setIsSending(false);
      }
    },
    [onNicknameNeeded],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    messages,
    isLoaded,
    error,
    clearError,
    isSending,
    readyAt,
    send,
  };
}
