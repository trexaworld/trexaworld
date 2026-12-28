"use client";

import { memo } from "react";
import { MessageCircle } from "lucide-react";

import { Flag } from "@/components/Flag";
import { getCountryByCode } from "@/data/countries";
import type { ChatMessage } from "@/lib/chatStore";
import { formatCompactNumber } from "@/lib/utils";

/** The way into the chat: who is here and the last thing somebody said. */
function ChatBarComponent({
  latest,
  activeUsers,
  hasNew,
  onOpen,
}: {
  latest: ChatMessage | undefined;
  activeUsers: number;
  /** Something they have not read yet. */
  hasNew: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="press surface pointer-events-auto mb-2 flex w-full max-w-[24rem] items-center gap-3 rounded-full p-1.5 pr-2 text-left"
    >
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white">
        <MessageCircle className="h-[22px] w-[22px]" strokeWidth={2.4} />
        {hasNew ? (
          <span className="absolute top-0 right-0 h-3 w-3 rounded-full bg-live ring-2 ring-panel" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[15px] leading-tight font-bold text-ink">
          World chat
          <span className="flex items-center gap-1 text-[13px] font-semibold text-up tabular-nums">
            <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-live" />
            {formatCompactNumber(activeUsers)} online
          </span>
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
            "Say something first"
          )}
        </span>
      </span>
      <span className="flex h-10 shrink-0 items-center rounded-full bg-accent px-4 text-[15px] font-semibold text-white">
        Join
      </span>
    </button>
  );
}

export const ChatBar = memo(ChatBarComponent);
