"use client";

import { memo } from "react";
import { MessageCircle } from "lucide-react";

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
  latest: ChatMessage | undefined;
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
        "press surface pointer-events-auto flex w-full shrink-0 items-center gap-3 rounded-full p-1.5 pr-2 text-left short:w-12 short:p-0.5",
        className,
      )}
    >
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white">
        <MessageCircle className="h-[22px] w-[22px]" strokeWidth={2.4} />
        {hasNew ? (
          <span className="absolute top-0 right-0 h-3 w-3 rounded-full bg-live ring-2 ring-panel" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1 short:hidden">
        <span className="flex items-center gap-2 text-[15px] leading-tight font-bold whitespace-nowrap text-ink">
          {t("World chat")}
          <OnlineCount count={activeUsers} className="text-[13px]" />
        </span>
        <span
          key={latest?.id}
          className="rise-in block truncate text-[15px] leading-snug text-sub"
        >
          {latest ? (
            <>
              <Flag country={getCountryByCode(latest.countryCode ?? "")} />{" "}
              {latest.name}: {latest.body}
            </>
          ) : (
            t("Say something first")
          )}
        </span>
      </span>
      <span className="flex h-10 shrink-0 items-center rounded-full bg-accent px-4 text-[15px] font-semibold text-white short:hidden">
        {t("Join")}
      </span>
    </button>
  );
}

export const ChatBar = memo(ChatBarComponent);
