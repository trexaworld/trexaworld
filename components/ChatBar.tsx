"use client";

import { memo } from "react";
import { MessageCircle } from "lucide-react";

import { ChatText } from "@/components/ChatText";
import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { OnlineCount } from "@/components/OnlineCount";
import { getCountryByCode } from "@/data/countries";
import type { ChatMessage } from "@/lib/chatStore";
import { cn } from "@/lib/utils";

/** The way into the chat: who is here and the last thing somebody said. */
function ChatBarComponent({
  latest,
  activeUsers,
  hasNew,
  onOpen,
  className,
}: {
  /** Null until the chat has been read. */
  latest: ChatMessage | null | undefined;
  activeUsers: number;
  /** Something they have not read yet. */
  hasNew: boolean;
  onOpen: () => void;
  className?: string;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("Open the world chat")}
      className={cn(
        "press pointer-events-auto flex h-10 w-full shrink-0 items-center gap-2.5 text-start short:h-12 short:w-12 lg:h-14 lg:rounded-[18px] lg:bg-panel lg:p-1.5 lg:shadow-float flat:h-11 flat:w-11 flat:p-0",
        className,
      )}
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-cell text-ink short:h-12 short:w-12 lg:h-11 lg:w-11">
        <MessageCircle className="h-5 w-5" strokeWidth={2.4} />
        {hasNew ? (
          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-live ring-2 ring-panel" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1 short:hidden flat:hidden">
        <span className="hidden items-center gap-2 text-[15px] leading-tight font-bold whitespace-nowrap text-ink lg:flex">
          {t("World chat")}
          <OnlineCount count={activeUsers} className="text-[13px]" />
        </span>
        <span
          key={latest?.id}
          className="rise-in block truncate text-[15px] leading-snug text-sub"
        >
          {latest ? (
            <>
              {latest.isSystem ? null : <><Flag country={getCountryByCode(latest.countryCode ?? "")} />{" "}</>}
              <span className="font-semibold text-ink">{latest.name}</span>{" "}
              <ChatText body={latest.body} isShort />
            </>
          ) : latest === null ? (
            t("The whole world in one room")
          ) : (
            t("Say something first")
          )}
        </span>
      </span>
      <span className="flex h-9 shrink-0 items-center rounded-[12px] bg-cell px-3.5 text-[15px] font-semibold text-ink short:hidden lg:h-10 flat:hidden">
        {t("Join")}
      </span>
    </button>
  );
}

export const ChatBar = memo(ChatBarComponent);
