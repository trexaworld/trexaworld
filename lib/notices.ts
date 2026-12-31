import type { ChatMessage } from "@/lib/chatStore";

/**
 * What the site itself says in the chat. Written here and nowhere else, so no
 * player can speak in its name.
 */
const NOTICES = [
  {
    id: "notice-crowd",
    at: "2026-12-31T19:26:00.000Z",
    body: "@RoyalViking41 our bug, sorry: the game took you for a bot. It's fixed, you should be able to attack now 🇷🇴 If not, write here.",
  },
] as const;

const SHOWN_MS = 24 * 60 * 60 * 1_000;

/** Puts them between the messages, where their time belongs. Oldest first. */
export function withNotices(messages: readonly ChatMessage[]): ChatMessage[] {
  const now = Date.now();
  const notices = NOTICES.flatMap(({ id, at, body }) => {
    const age = now - Date.parse(at);
    const before = messages.findLast(({ createdAt }) => Date.parse(createdAt) <= Date.parse(at));
    if (age < 0 || age > SHOWN_MS || !before) return [];
    const seq = before.seq + 0.5;
    return [{ id, seq, name: "Misanthropic", countryCode: null, body, createdAt: at, isSystem: true }];
  });
  return [...messages, ...notices].sort((a, b) => a.seq - b.seq);
}
