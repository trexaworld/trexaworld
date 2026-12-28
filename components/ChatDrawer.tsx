"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ArrowDown, ArrowUp, Flag as FlagIcon } from "lucide-react";
import { toast } from "sonner";

import { Flag } from "@/components/Flag";
import { NicknameForm } from "@/components/NicknameForm";
import { Sheet, SheetTitle } from "@/components/Sheet";
import { COUNTRIES, getCountryByCode, originLabel } from "@/data/countries";
import { useChat } from "@/hooks/useChat";
import { CHAT_MAX_LENGTH } from "@/lib/chatLimits";
import type { ChatMessage } from "@/lib/chatStore";
import { complaintFeedText, formatComplaintNumber } from "@/lib/complaints";
import type { OtherNames } from "@/lib/nicknameStore";
import { cn, formatCompactNumber, formatRelativeTime } from "@/lib/utils";
import type { VoteEvent } from "@/lib/voteStore";

const COUNTRY_KEY = "ms_chat_country_v1";
const REPORTED_KEY = "ms_chat_reported_v1";
const NEAR_BOTTOM_PX = 90;
const MAX_COMPLAINT_ROWS = 8;

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode: nothing to remember.
  }
}

/** What else they were called, under their message. */
function OtherNamesLine({ messageId }: { messageId: string }) {
  const [text, setText] = useState("Looking");
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/chat/names?id=${messageId}`, { signal: stop.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const { current, old } = (await response.json()) as OtherNames;
        const parts = [
          current ? `Now ${current}` : "",
          old.length > 0 ? `Before: ${old.join(", ")}` : "",
        ].filter(Boolean);
        setText(parts.join(". ") || "No other nicknames");
      })
      .catch(() => {
        if (!stop.signal.aborted) setText("Couldn't load that. Try again.");
      });
    return () => stop.abort();
  }, [messageId]);
  return (
    <p aria-live="polite" className="rise-in px-3 pt-1 text-[12px] [overflow-wrap:anywhere] text-sub">
      {text}
    </p>
  );
}

const MessageRow = memo(function MessageRow({
  message,
  onReport,
}: {
  message: ChatMessage;
  onReport: (id: string) => void;
}) {
  const [showsNames, setShowsNames] = useState(false);
  return (
    <li className="group rise-in flex items-end gap-2 px-4 py-1.5">
      <span className="mb-1 text-[26px] leading-none">
        <Flag country={getCountryByCode(message.countryCode ?? "")} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-1.5 px-3 text-[12px] text-sub">
          <button
            type="button"
            onClick={() => setShowsNames((shown) => !shown)}
            aria-expanded={showsNames}
            title="Other nicknames"
            className="press -my-2 min-w-0 truncate py-2 font-semibold"
          >
            {message.name}
          </button>
          <span className="shrink-0">
            {formatRelativeTime(message.createdAt)}
          </span>
        </p>
        <p className="mt-0.5 w-fit max-w-full rounded-[20px] bg-cell px-3.5 py-2 text-[17px] leading-snug [overflow-wrap:anywhere] text-ink">
          {message.body}
        </p>
        {showsNames ? <OtherNamesLine messageId={message.id} /> : null}
      </div>
      <button
        type="button"
        onClick={() => onReport(message.id)}
        aria-label={`Report message from ${message.name}`}
        title="Report"
        className="press -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sub opacity-45 hover:bg-fill hover:opacity-100 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-70"
      >
        <FlagIcon className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
    </li>
  );
});

const ComplaintRow = memo(function ComplaintRow({
  event,
}: {
  event: VoteEvent;
}) {
  const country = getCountryByCode(event.countryCode);
  if (!country) return null;
  return (
    <li className="rise-in truncate px-4 py-1.5 text-center text-[12px] text-sub">
      <Flag country={country} />{" "}
      {event.number ? `${formatComplaintNumber(event.number)}: ` : ""}
      {event.name ? `${event.name} from ` : ""}
      {country.name}
      {originLabel(event.originCode) ? ` (${originLabel(event.originCode)})` : ""}{" "}
      {complaintFeedText(event)}
    </li>
  );
});

/** Seconds left on the send cooldown; ticks here so the list stays still. */
function useSecondsUntil(readyAt: number): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const update = () =>
      setSeconds(Math.max(0, Math.ceil((readyAt - Date.now()) / 1_000)));
    update();
    if (readyAt <= Date.now()) return;
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [readyAt]);
  return seconds;
}

function Composer({
  nickname,
  onClaimNickname,
  defaultCountryCode,
  isSending,
  readyAt,
  error,
  onClearError,
  onSend,
}: {
  nickname: string | null;
  onClaimNickname: (name: string) => Promise<string | null>;
  defaultCountryCode: string | null;
  isSending: boolean;
  readyAt: number;
  error: string | null;
  onClearError: () => void;
  onSend: ReturnType<typeof useChat>["send"];
}) {
  const [body, setBody] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [pickedCountry, setPickedCountry] = useState(() =>
    readStorage(COUNTRY_KEY),
  );
  const seconds = useSecondsUntil(readyAt);
  const country = getCountryByCode(pickedCountry || (defaultCountryCode ?? ""));
  const canSend = body.trim().length > 0 && !isSending && seconds === 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    const sent = await onSend({
      body,
      countryCode: country?.code ?? null,
    });
    if (sent) setBody("");
  };

  if (!nickname || isRenaming) {
    return (
      <div className="above-dock relative z-10 shrink-0 border-t border-line bg-page px-4 pt-3">
        <label
          htmlFor="chat-nickname"
          className="block px-2 pb-2 text-[15px] font-semibold text-ink"
        >
          {nickname ? "Change your nickname" : "Pick a nickname to join in"}
        </label>
        <NicknameForm
          id="chat-nickname"
          current={nickname}
          action={nickname ? "Save" : "Join"}
          onClaim={onClaimNickname}
          onDone={() => {
            setIsRenaming(false);
            onClearError();
          }}
        />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="above-dock relative z-10 shrink-0 bg-page border-t border-line px-4 pt-2.5"
    >
      {error ? (
        <p role="alert" className="px-2 pb-2 text-[13px] text-accent-text">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <label className="press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cell text-[24px] leading-none hover:bg-fill-strong">
          <Flag country={country} />
          <select
            aria-label="Your country"
            value={country?.code ?? ""}
            onChange={(event) => {
              setPickedCountry(event.target.value);
              writeStorage(COUNTRY_KEY, event.target.value);
            }}
            className="absolute inset-0 cursor-pointer text-[16px] opacity-0"
          >
            <option value="">No country</option>
            {COUNTRIES.map((option) => (
              <option key={option.code} value={option.code}>
                {option.flag} {option.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex h-11 min-w-0 flex-1 items-center rounded-full bg-cell pr-1 pl-4">
          <input
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              if (error) onClearError();
            }}
            maxLength={CHAT_MAX_LENGTH}
            placeholder="Vent here"
            aria-label="Message"
            autoComplete="off"
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-sub"
          />
          <button
            type="submit"
            disabled={!canSend}
            // Keeps the keyboard up, so the next message can follow at once.
            onMouseDown={(event) => event.preventDefault()}
            aria-label={seconds > 0 ? `Wait ${seconds} seconds` : "Send"}
            className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-white tabular-nums disabled:bg-fill-strong disabled:text-sub"
          >
            {seconds > 0 ? (
              seconds
            ) : (
              <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.5} />
            )}
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setIsRenaming(true)}
        className="press mt-1 flex h-8 items-center px-2 text-[13px] text-sub"
      >
        Chatting as&nbsp;<span className="font-semibold text-ink">{nickname}</span>
      </button>
    </form>
  );
}

type FeedItem =
  | { kind: "message"; at: number; message: ChatMessage }
  | { kind: "complaint"; at: number; event: VoteEvent };

function ChatDrawerComponent({
  open,
  instant,
  onClose,
  onSeen,
  complaints,
  activeUsers,
  defaultCountryCode,
  nickname,
  onClaimNickname,
  onNicknameNeeded,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  /** Tells which message the visitor has seen last. */
  onSeen: (lastSeq: number) => void;
  complaints: readonly VoteEvent[];
  activeUsers: number;
  defaultCountryCode: string | null;
  nickname: string | null;
  onClaimNickname: (name: string) => Promise<string | null>;
  onNicknameNeeded: () => void;
}) {
  const chat = useChat(open, onNicknameNeeded);
  const { report } = chat;
  const lastSeq = chat.messages.at(-1)?.seq ?? 0;
  useEffect(() => {
    if (open && lastSeq > 0) onSeen(lastSeq);
  }, [lastSeq, onSeen, open]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const lastTopRef = useRef(0);
  const newestRef = useRef<string | null>(null);
  /** The row being read, and how far it is from the top of the list. */
  const anchorRef = useRef<{ row: HTMLElement; top: number } | null>(null);
  const [hasUnseen, setHasUnseen] = useState(false);
  const [reported, setReported] = useState<ReadonlySet<string>>(
    () => new Set(readStorage(REPORTED_KEY).split(",").filter(Boolean)),
  );

  const feed = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [
      ...chat.messages
        .filter((message) => !reported.has(message.id))
        .map((message) => ({
          kind: "message" as const,
          at: Date.parse(message.createdAt),
          message,
        })),
      ...complaints.slice(0, MAX_COMPLAINT_ROWS).map((event) => ({
        kind: "complaint" as const,
        at: Date.parse(event.votedAt),
        event,
      })),
    ];
    return items.sort((a, b) => a.at - b.at);
  }, [chat.messages, complaints, reported]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior) => {
    const list = listRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior });
  }, []);

  // Follow new messages only when the reader is already at the bottom.
  useLayoutEffect(() => {
    const list = listRef.current;
    const newest = feed.at(-1);
    if (!open || !list || !newest) return;
    const newestId =
      newest.kind === "message" ? newest.message.id : newest.event.id;
    const isFirst = newestRef.current === null;
    const isNew = newestRef.current !== newestId;
    newestRef.current = newestId;
    // Rows leave at the top as new ones arrive. Keep the one being read still.
    const anchor = anchorRef.current;
    if (anchor?.row.isConnected) {
      const shift = anchor.row.offsetTop - list.scrollTop - anchor.top;
      if (Math.abs(shift) > 1) list.scrollTop += shift;
    }
    if (isNearBottomRef.current) {
      // One message glides in; after a pause or a flood, just be there.
      const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
      const isGlide = isNew && !isFirst && gap < list.clientHeight * 0.6;
      scrollToBottom(isGlide ? "smooth" : "instant");
      return;
    }
    if (!isNew) return;
    const frame = requestAnimationFrame(() => setHasUnseen(true));
    return () => cancelAnimationFrame(frame);
  }, [feed, open, scrollToBottom]);

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    // Only going up means reading back; a glide down passes through here too.
    if (distance < NEAR_BOTTOM_PX) isNearBottomRef.current = true;
    else if (list.scrollTop < lastTopRef.current - 1) {
      isNearBottomRef.current = false;
    }
    lastTopRef.current = list.scrollTop;
    const rows = list.querySelectorAll<HTMLElement>("[role=log] > li");
    const row = [...rows].find(
      (item) => item.offsetTop + item.offsetHeight > list.scrollTop,
    );
    anchorRef.current = row ? { row, top: row.offsetTop - list.scrollTop } : null;
    if (isNearBottomRef.current && hasUnseen) setHasUnseen(false);
  };

  // Stay on the newest message when the keyboard changes the list's height.
  useEffect(() => {
    const list = listRef.current;
    if (!open || !list) return;
    const observer = new ResizeObserver(() => {
      if (isNearBottomRef.current) scrollToBottom("instant");
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [open, scrollToBottom]);

  const handleReport = useCallback(
    (id: string) => {
      setReported((prev) => {
        const next = new Set(prev).add(id);
        writeStorage(REPORTED_KEY, [...next].slice(-100).join(","));
        return next;
      });
      void report(id);
      toast("Reported. You won't see that message again.");
    },
    [report],
  );

  const handleSend = useCallback<typeof chat.send>(
    async (input) => {
      isNearBottomRef.current = true;
      return chat.send(input);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send is stable
    [chat.send],
  );

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label="World chat"
      className="lg:h-[calc(100dvh-16.5rem)]"
      header={
        <SheetTitle
          title="Chat"
          subtitle={`${formatCompactNumber(activeUsers)} online`}
        />
      }
    >
      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          data-scroll
          onScroll={handleScroll}
          className="relative flex h-full flex-col overflow-y-auto overscroll-contain py-2 [overflow-anchor:none]"
        >
          {feed.length === 0 && chat.isLoaded ? (
            <div className="m-auto px-8 text-center">
              <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
                Nobody is venting yet
              </p>
              <p className="mt-1 text-[15px] text-sub">
                Go first. Roast the AI, not the people.
              </p>
            </div>
          ) : (
            <ul role="log" aria-label="Messages" className="mt-auto">
              {feed.map((item) =>
                item.kind === "message" ? (
                  <MessageRow
                    key={item.message.id}
                    message={item.message}
                    onReport={handleReport}
                  />
                ) : (
                  <ComplaintRow key={item.event.id} event={item.event} />
                ),
              )}
            </ul>
          )}
        </div>
        <button
          type="button"
          data-open={hasUnseen}
          inert={!hasUnseen}
          onClick={() => scrollToBottom("smooth")}
          className={cn(
            "pop absolute inset-x-0 bottom-3 mx-auto flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-semibold text-panel",
          )}
        >
          <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.5} />
          New messages
        </button>
      </div>
      <Composer
        nickname={nickname}
        onClaimNickname={onClaimNickname}
        defaultCountryCode={defaultCountryCode}
        isSending={chat.isSending}
        readyAt={chat.readyAt}
        error={chat.error}
        onClearError={chat.clearError}
        onSend={handleSend}
      />
    </Sheet>
  );
}

export const ChatDrawer = memo(ChatDrawerComponent);
export default ChatDrawer;
