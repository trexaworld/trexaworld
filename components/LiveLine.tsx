"use client";

import { memo, useEffect, useState, useSyncExternalStore } from "react";

import { AttackLine } from "@/components/AttackFeed";
import { Flag } from "@/components/Flag";
import { getCountryByCode } from "@/data/countries";
import type { AttackStream } from "@/lib/attackStream";
import type { ChatMessage } from "@/lib/chatStore";
import type { Attack } from "@/lib/war";

const TURN_MS = 4_500;
const NO_MESSAGES: readonly ChatMessage[] = [];
const zero = () => 0;

/**
 * What the world is doing, one line at a time: the newest hit and the last few
 * things people really said. Whatever is new goes first.
 */
function LiveLineComponent({
  attacks,
  stream,
  chat,
  onOpenRanking,
  onOpenChat,
}: {
  attacks: readonly Attack[];
  stream: AttackStream;
  /** Oldest first; null until the first answer. */
  chat: readonly ChatMessage[] | null;
  onOpenRanking: () => void;
  onOpenChat: () => void;
}) {
  const shownNumber = useSyncExternalStore(
    stream.onShow,
    stream.getShownNumber,
    zero,
  );
  const attack = attacks.find(({ number }) => number <= shownNumber) ?? null;
  const messages = chat ?? NO_MESSAGES;
  const items = [
    ...(attack ? [{ id: `attack-${attack.number}`, attack, message: null }] : []),
    ...messages
      .toReversed()
      .map((message) => ({ id: message.id, attack: null, message })),
  ];
  const attackId = attack?.number ?? 0;
  const messageId = messages.at(-1)?.id ?? "";
  const [turn, setTurn] = useState({ attackId, messageId, index: 0 });
  if (turn.attackId !== attackId || turn.messageId !== messageId) {
    const isMessageNew = turn.attackId === attackId && attack !== null;
    setTurn({ attackId, messageId, index: isMessageNew ? 1 : 0 });
  }

  const count = items.length;
  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setTurn((current) => ({ ...current, index: (current.index + 1) % count }));
    }, TURN_MS);
    return () => window.clearInterval(timer);
  }, [count, attackId, messageId]);

  const item = items[turn.index] ?? items[0];
  if (!item) return <span className="min-w-0 flex-1" />;
  return (
    <button
      type="button"
      onClick={item.attack ? onOpenRanking : onOpenChat}
      className="press flex h-9 min-w-0 flex-1 items-center text-left text-[15px] text-sub"
    >
      <span key={item.id} className="rise-in flex min-w-0 items-center gap-2">
        {item.attack ? (
          <AttackLine attack={item.attack} />
        ) : (
          <span className="truncate">
            <Flag country={getCountryByCode(item.message.countryCode ?? "")} />{" "}
            <span className="font-semibold text-ink">{item.message.name}</span>{" "}
            {item.message.body}
          </span>
        )}
      </span>
    </button>
  );
}

export const LiveLine = memo(LiveLineComponent);
