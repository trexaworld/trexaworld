"use client";

import { memo, useEffect, useEffectEvent } from "react";
import { Megaphone, MessageCircle } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { getCountryByCode } from "@/data/countries";
import { cn } from "@/lib/utils";

const SHOWN_MS = 5_600;

export interface PeekMessage {
  id: string;
  name: string;
  countryCode: string | null;
  body: string;
}

const KINDS = {
  chat: { title: "World chat", action: "Open the world chat", Icon: MessageCircle },
  complaint: { title: "New complaint", action: "Open the complaints", Icon: Megaphone },
} as const;

/** What people are really saying, for a moment, then out of the way. */
function ChatPeekComponent({
  kind,
  messages,
  onOpen,
  onDone,
}: {
  kind: keyof typeof KINDS;
  messages: readonly PeekMessage[];
  onOpen: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const { title, action, Icon } = KINDS[kind];
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    const timer = window.setTimeout(() => finish(), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    // It lies over the globe, so only what is drawn can be pressed.
    <div
      className="chat-peek pointer-events-none flex w-full max-w-[24rem] flex-col items-start gap-1.5 text-left"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={t(action)}
        className="chat-bubble pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[13px] leading-none font-semibold text-white"
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={2.6} />
        {t(title)}
      </button>
      {messages.map((message, index) => (
          <button
            type="button"
            key={message.id}
            onClick={onOpen}
            style={{ animationDelay: `${index * 450}ms` }}
            className={cn(
              "chat-bubble surface pointer-events-auto max-w-[88%] cursor-pointer text-left rounded-[20px] rounded-bl-[6px] px-4 py-2",
              // Short screens only have room for the newest.
              index < messages.length - 1 && "[@media(max-height:760px)]:hidden",
            )}
          >
            <span className="block text-[13px] leading-tight font-semibold text-sub">
              <Flag country={getCountryByCode(message.countryCode ?? "")} />{" "}
              {message.name}
            </span>
            <span className="line-clamp-2 text-[15px] leading-snug break-words text-ink">
              {message.body}
            </span>
          </button>
        ))}
    </div>
  );
}

export const ChatPeek = memo(ChatPeekComponent);
