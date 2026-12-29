"use client";

import { memo, useEffect, useState } from "react";
import { ChevronRight, MessageCircle } from "lucide-react";

import { Flag } from "@/components/Flag";
import { getCountryByCode } from "@/data/countries";
import type { ChatMessage } from "@/lib/chatStore";
import { formatRelativeTime } from "@/lib/utils";

const TURN_MS = 4_500;
const NO_MESSAGES: readonly ChatMessage[] = [];

/** The way into the chat: the last few things people really said, in turn. */
function ChatBarComponent({
  latest,
  hasNew,
  onOpen,
}: {
  /** Oldest first; null until the first answer. */
  latest: readonly ChatMessage[] | null;
  /** Something they have not read yet. */
  hasNew: boolean;
  onOpen: () => void;
}) {
  const messages = latest ?? NO_MESSAGES;
  const newestId = messages.at(-1)?.id ?? null;
  const [turn, setTurn] = useState({ newestId, back: 0 });
  // A new message always goes first.
  if (turn.newestId !== newestId) setTurn({ newestId, back: 0 });
  const count = messages.length;
  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setTurn((current) => ({ ...current, back: (current.back + 1) % count }));
    }, TURN_MS);
    return () => window.clearInterval(timer);
  }, [count, newestId]);
  const shown = messages[count - 1 - turn.back] ?? messages.at(-1);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open the world chat"
      className="press surface pointer-events-auto flex h-12 w-full max-w-[26rem] shrink-0 items-center gap-2.5 rounded-full pr-3.5 pl-1.5 text-left text-[15px] text-sub lg:max-w-none"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fill text-ink">
        <MessageCircle className="h-5 w-5" strokeWidth={2.2} />
        {hasNew ? (
          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-accent ring-2 ring-panel" />
        ) : null}
      </span>
      {shown ? (
        <span key={shown.id} className="rise-in flex min-w-0 flex-1 items-center gap-2">
          <span className="min-w-0 flex-1 truncate">
            <Flag country={getCountryByCode(shown.countryCode ?? "")} />{" "}
            <span className="font-semibold text-ink">{shown.name}</span>{" "}
            {shown.body}
          </span>
          <span className="shrink-0 text-[13px] tabular-nums">
            {formatRelativeTime(shown.createdAt)}
          </span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">
          <span className="font-semibold text-ink">World chat</span> Say something
          first
        </span>
      )}
      <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={2.6} />
    </button>
  );
}

export const ChatBar = memo(ChatBarComponent);
