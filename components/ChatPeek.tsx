"use client";

import { memo, useEffect, useEffectEvent } from "react";
import { MessageCircle } from "lucide-react";

import { ChatText } from "@/components/ChatText";
import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { getCountryByCode } from "@/data/countries";
import { cn } from "@/lib/utils";

const SHOWN_MS = 5_600;

export interface PeekMessage {
  isSystem?: boolean;
  id: string;
  name: string;
  countryCode: string | null;
  body: string;
}

/** What people are really saying, for a moment, then out of the way. */
function ChatPeekComponent({
  messages,
  onOpen,
  onDone,
}: {
  messages: readonly PeekMessage[];
  onOpen: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    const timer = window.setTimeout(() => finish(), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    // It lies over the globe, so only what is drawn can be pressed.
    <div
      className="chat-peek pointer-events-none flex w-full max-w-[24rem] flex-col items-start gap-1.5 text-start"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("Open the world chat")}
        className="chat-bubble pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[13px] leading-none font-semibold text-page"
      >
        <MessageCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
        {t("World chat")}
      </button>
      {messages.map((message, index) => (
          <button
            type="button"
            key={message.id}
            onClick={onOpen}
            style={{ animationDelay: `${index * 450}ms` }}
            className={cn(
              "chat-bubble surface pointer-events-auto max-w-[88%] cursor-pointer text-start rounded-[20px] rounded-es-[6px] px-4 py-2",
              // Short screens only have room for the newest.
              index < messages.length - 1 && "[@media(max-height:760px)]:hidden",
            )}
          >
            <span className="block text-[13px] leading-tight font-semibold text-sub">
              {message.isSystem ? null : <><Flag country={getCountryByCode(message.countryCode ?? "")} />{" "}</>}
              {message.name}
            </span>
            <span className="line-clamp-2 text-[15px] leading-snug break-words text-ink">
              <ChatText body={message.body} isShort />
            </span>
          </button>
        ))}
    </div>
  );
}

export const ChatPeek = memo(ChatPeekComponent);
