"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { getCountryByCode } from "@/data/countries";
import type { ModerationAction, ModerationMessage } from "@/lib/chatStore";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { WrittenComplaint } from "@/lib/voteStore";
import { createTranslate } from "@/lib/languages/translate";

/** Only the moderator sees this page. */
const IN_ENGLISH = createTranslate("en", {});

const REFRESH_MS = 10_000;
const BUTTON =
  "press min-h-9 rounded-full bg-fill px-3.5 text-[13px] font-semibold text-ink hover:bg-fill-strong disabled:opacity-50";

export function ModerationPanel() {
  // Kept in memory only: closing the tab signs the moderator out.
  const [token, setToken] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ModerationMessage[]>([]);
  const [notes, setNotes] = useState<WrittenComplaint[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const request = useCallback(
    async (
      withToken: string,
      action?:
        | { messageId: string; action: ModerationAction }
        | { complaintId: string; action: "remove-words" },
    ): Promise<boolean> => {
      setIsBusy(true);
      try {
        const response = await fetch("/api/chat/moderate", {
          method: action ? "POST" : "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${withToken}`,
            ...(action ? { "Content-Type": "application/json" } : {}),
          },
          body: action ? JSON.stringify(action) : undefined,
        });
        const data = (await response.json()) as {
          messages?: ModerationMessage[];
          notes?: WrittenComplaint[];
          error?: string;
        };
        setError(data.error ?? null);
        if (data.messages) setMessages(data.messages);
        if (data.notes) setNotes(data.notes);
        return response.ok;
      } catch {
        setError("Network error.");
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void request(token);
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [request, token]);

  const handleSignIn = async (event: FormEvent) => {
    event.preventDefault();
    if (await request(draft.trim())) {
      setToken(draft.trim());
      setDraft("");
    }
  };

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-[26px] font-semibold tracking-tight text-ink">
        Moderation
      </h1>
      {error ? (
        <p role="alert" className="mt-2 text-[14px] text-accent-text">
          {error}
        </p>
      ) : null}

      {!token ? (
        <form onSubmit={handleSignIn} className="mt-5 flex gap-2">
          <input
            type="password"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Moderator token"
            aria-label="Moderator token"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-full bg-fill px-5 text-[16px] text-ink outline-none placeholder:text-sub"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isBusy}
            className="press h-11 rounded-full bg-accent px-6 text-[15px] font-semibold text-white disabled:opacity-50"
          >
            Open
          </button>
        </form>
      ) : (
        <>
          {notes.length > 0 ? (
            <section className="mt-6">
              <h2 className="text-[17px] font-semibold text-ink">
                Complaints
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {notes.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 py-3">
                    <p className="min-w-0 flex-1 text-[15px] [overflow-wrap:anywhere] text-ink">
                      {getCountryByCode(entry.countryCode)?.flag}{" "}
                    <span className="font-semibold">{entry.name}</span>{" "}
                    {entry.note}{" "}
                      <span className="text-[13px] text-sub">
                        {formatRelativeTime(IN_ENGLISH, entry.votedAt)}
                      </span>
                    </p>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void request(token, {
                          complaintId: entry.id,
                          action: "remove-words",
                        })
                      }
                      className={BUTTON}
                    >
                      Remove words
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <h2 className="mt-8 text-[17px] font-semibold text-ink">Chat</h2>
          <ul className="mt-2 divide-y divide-line">
            {messages.length === 0 ? (
              <li className="py-8 text-[14px] text-sub">No messages yet.</li>
            ) : null}
            {messages.map((message) => {
              const act = (action: ModerationAction) =>
                void request(token, { messageId: message.id, action });
              return (
                <li key={message.id} className="py-4">
                  <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-sub">
                    <span className="font-semibold">
                      {getCountryByCode(message.countryCode ?? "")?.flag ??
                        "🌍"}{" "}
                      {message.name}
                    </span>
                    {formatRelativeTime(IN_ENGLISH, message.createdAt)}
                    {message.reports > 0 ? (
                      <span className="font-semibold text-accent-text">
                        {message.reports}{" "}
                        {message.reports === 1 ? "report" : "reports"}
                      </span>
                    ) : null}
                    {message.hidden ? <span>Hidden</span> : null}
                    {message.banned ? <span>Banned</span> : null}
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-[15px] [overflow-wrap:anywhere] text-ink",
                      message.hidden && "opacity-50",
                    )}
                  >
                    <bdi>{message.body}</bdi>
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => act(message.hidden ? "restore" : "hide")}
                      className={BUTTON}
                    >
                      {message.hidden ? "Restore" : "Hide"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => act(message.banned ? "unban" : "ban")}
                      className={BUTTON}
                    >
                      {message.banned ? "Unban" : "Ban author"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
