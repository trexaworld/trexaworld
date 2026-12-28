"use client";

import { memo, useEffect, useEffectEvent } from "react";
import { MessageCircle } from "lucide-react";

import { getCountryByCode } from "@/data/countries";
import type { ChatMessage } from "@/lib/chatStore";

const SHOWN_MS = 5_600;

/** What people are really saying, for a moment, then out of the way. */
function ChatPeekComponent({
  messages,
  onOpen,
  onDone,
}: {
  messages: readonly ChatMessage[];
  onOpen: () => void;
  onDone: () => void;
}) {
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    const timer = window.setTimeout(() => finish(), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open the world chat"
      className="chat-peek press pointer-events-auto mb-3 flex w-full max-w-[24rem] flex-col items-start gap-1.5 text-left"
    >
      <span className="chat-bubble flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[13px] leading-none font-semibold text-white">
        <MessageCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
        World chat
      </span>
      {messages.length === 0 ? (
        <span className="chat-bubble surface rounded-[20px] rounded-bl-[6px] px-4 py-2.5 text-[15px] text-ink">
          Nobody has said anything yet.{" "}
          <span className="font-semibold text-accent-text">Be first</span>
        </span>
      ) : (
        messages.map((message, index) => (
          <span
            key={message.id}
            style={{ animationDelay: `${index * 450}ms` }}
            className="chat-bubble surface max-w-[88%] rounded-[20px] rounded-bl-[6px] px-4 py-2.5"
          >
            <span className="block text-[13px] leading-tight font-semibold text-sub">
              {getCountryByCode(message.countryCode ?? "")?.flag ?? "🌍"}{" "}
              {message.name}
            </span>
            <span className="line-clamp-2 text-[15px] leading-snug break-words text-ink">
              {message.body}
            </span>
          </span>
        ))
      )}
    </button>
  );
}

export const ChatPeek = memo(ChatPeekComponent);
