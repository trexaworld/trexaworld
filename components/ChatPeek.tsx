"use client";

import { memo, useEffect, useEffectEvent } from "react";
import { MessageCircle } from "lucide-react";

import { Flag } from "@/components/Flag";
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
    // It lies over the globe, so only the label opens the chat.
    <div
      className="chat-peek pointer-events-none mb-3 flex w-full max-w-[24rem] flex-col items-start gap-1.5 text-left"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open the world chat"
        className="chat-bubble pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[13px] leading-none font-semibold text-white"
      >
        <MessageCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
        World chat
      </button>
      {messages.map((message, index) => (
          <span
            key={message.id}
            style={{ animationDelay: `${index * 450}ms` }}
            className="chat-bubble surface max-w-[88%] rounded-[20px] rounded-bl-[6px] px-4 py-2.5"
          >
            <span className="block text-[13px] leading-tight font-semibold text-sub">
              <Flag country={getCountryByCode(message.countryCode ?? "")} />{" "}
              {message.name}
            </span>
            <span className="line-clamp-2 text-[15px] leading-snug break-words text-ink">
              {message.body}
            </span>
          </span>
        ))}
    </div>
  );
}

export const ChatPeek = memo(ChatPeekComponent);
