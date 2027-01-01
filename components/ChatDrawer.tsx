"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";

import { ChatText } from "@/components/ChatText";
import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { onlineLabel } from "@/components/OnlineCount";
import { Flag } from "@/components/Flag";
import { NicknameForm } from "@/components/NicknameForm";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { Sheet, SheetTitle } from "@/components/Sheet";
import { COUNTRIES, getCountryByCode } from "@/data/countries";
import { useChat } from "@/hooks/useChat";
import { CHAT_MAX_LENGTH } from "@/lib/chatLimits";
import type { ChatMessage } from "@/lib/chatStore";
import { cryInEnglish, readCry } from "@/lib/cries";
import { isReadyBody } from "@/lib/readyAnswers";
import { cn, formatRelativeTime } from "@/lib/utils";

const COUNTRY_KEY = "ms_chat_country_v1";
const NEAR_BOTTOM_PX = 90;
const CRIES = ["⚔️ Attack!", "GG 🤝", "Revenge 😤", "LOL 😂", "Help 🆘"];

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

/** Somebody who goes on talking needs no new name above every line. */
const SAME_BREATH_MS = 5 * 60_000;
const goesOn = (message: ChatMessage, previous: ChatMessage | undefined) =>
  previous !== undefined &&
  !isReadyBody(previous.body) &&
  previous.name === message.name &&
  previous.countryCode === message.countryCode &&
  Date.parse(message.createdAt) - Date.parse(previous.createdAt) < SAME_BREATH_MS;

const MessageRow = memo(function MessageRow({
  message,
  isOwn,
  isGoingOn,
  onShowPlayer,
}: {
  message: ChatMessage;
  isOwn: boolean;
  /** Right after another one of theirs. */
  isGoingOn: boolean;
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  const t = useT();
  const showPlayer = () =>
    onShowPlayer({
      name: message.name,
      countryCode: message.countryCode,
      messageId: message.id,
    });
  // Picked, not typed: one quiet line, so it never drowns the talk.
  if (isReadyBody(message.body)) {
    return (
      <li className="rise-in px-4">
        <button
          type="button"
          onClick={showPlayer}
          className="press flex min-h-9 w-full items-center gap-2 py-1 text-start text-[14px] leading-tight text-sub"
        >
          <span className="flex w-[35px] shrink-0 justify-center text-[17px] leading-none">
            <Flag country={getCountryByCode(message.countryCode ?? "")} />
          </span>
          <span className="min-w-0 flex-1 text-pretty">
            <span className="font-semibold text-ink">{message.name}</span>{" "}
            <ChatText body={message.body} isShort />
          </span>
          <span className="shrink-0 text-[12px]">{formatRelativeTime(t, message.createdAt)}</span>
        </button>
      </li>
    );
  }
  if (isOwn) {
    return (
      <li className={cn("rise-in flex flex-col items-end px-4", isGoingOn ? "py-0.5" : "pt-2 pb-0.5")}>
        {isGoingOn ? null : (
          <span className="px-3 pb-0.5 text-[12px] text-sub">
            {formatRelativeTime(t, message.createdAt)}
          </span>
        )}
        <p className="w-fit max-w-[82%] rounded-[20px] rounded-ee-[8px] bg-ink px-3.5 py-2 text-[17px] leading-snug [overflow-wrap:anywhere] text-page">
          <span className="sr-only">{t("You")}: </span>
          <ChatText body={message.body} />
        </p>
      </li>
    );
  }
  if (message.isSystem) {
    return (
      <li className="rise-in flex items-start gap-3 px-4 pt-2 pb-0.5">
        <BrandLogo size={32} className="mt-5" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1.5 px-3 pb-0.5 text-[12px] text-sub">
            <span className="font-semibold text-accent-text">{message.name}</span>
            <span>{formatRelativeTime(t, message.createdAt)}</span>
          </p>
          <p className="w-fit max-w-[92%] rounded-[20px] rounded-es-[8px] bg-accent-text/15 px-3.5 py-2 text-[17px] leading-snug [overflow-wrap:anywhere] text-ink">
            <ChatText body={message.body} />
          </p>
        </div>
      </li>
    );
  }
  return (
    <li className={cn("rise-in flex items-start gap-2 px-4", isGoingOn ? "py-0.5" : "pt-2 pb-0.5")}>
      {isGoingOn ? (
        <span className="w-[35px] shrink-0" />
      ) : (
        <button
          type="button"
          onClick={showPlayer}
          aria-hidden="true"
          tabIndex={-1}
          className="press -m-1.5 flex w-[47px] shrink-0 justify-center p-1.5 pt-5 text-[26px] leading-none"
        >
          <Flag country={getCountryByCode(message.countryCode ?? "")} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        {isGoingOn ? null : (
          <p className="flex items-baseline gap-1.5 px-3 pb-0.5 text-[12px] text-sub">
            <button
              type="button"
              onClick={showPlayer}
              aria-label={t("About {name}", { name: message.name })}
              className="press -my-2 flex min-w-0 items-center py-2 font-semibold"
            >
              <span className="truncate">{message.name}</span>
              <ChevronRight className="h-3 w-3 shrink-0" strokeWidth={2.8} />
            </button>
            <span className="shrink-0">
              {formatRelativeTime(t, message.createdAt)}
            </span>
          </p>
        )}
        <p className="w-fit max-w-[92%] rounded-[20px] rounded-es-[8px] bg-cell px-3.5 py-2 text-[17px] leading-snug [overflow-wrap:anywhere] text-ink">
          <ChatText body={message.body} />
        </p>
      </div>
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
  const t = useT();
  const [body, setBody] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [pickedCountry, setPickedCountry] = useState(() =>
    readStorage(COUNTRY_KEY),
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const seconds = useSecondsUntil(readyAt);
  const country = getCountryByCode(pickedCountry || (defaultCountryCode ?? ""));
  const canSend = body.trim().length > 0 && !isSending && seconds === 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    const sent = await onSend({
      body: cryInEnglish(t, body.trim()),
      countryCode: country?.code ?? null,
    });
    // What was typed while this one was on its way is the next message.
    if (sent) setBody((now) => (now === body ? "" : now));
  };

  if (!nickname || isRenaming) {
    return (
      <div className="above-dock relative z-10 shrink-0 border-t border-line bg-page px-4 pt-3">
        <label
          htmlFor="chat-nickname"
          className="block px-2 pb-2 text-[15px] font-semibold text-ink"
        >
          {nickname ? t("Change your nickname") : t("Pick a nickname to join in")}
        </label>
        <NicknameForm
          id="chat-nickname"
          current={nickname}
          action={nickname ? t("Save") : t("Join")}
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
          {t(error)}
        </p>
      ) : null}
      {body ? null : (
        // Something to say in one tap, in words every country reads.
        <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] low:hidden">
          {(country ? [`${country.flag} #1`, ...CRIES] : CRIES)
            .map((line) => readCry(t, line) ?? line)
            .map((cry) => (
            <button
              key={cry}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setBody(cry);
                inputRef.current?.focus();
              }}
              className="press h-9 shrink-0 rounded-[12px] bg-cell px-3.5 text-[15px] font-semibold text-ink"
            >
              {cry}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <label className="press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-cell text-[24px] leading-none hover:bg-fill-strong">
          <Flag country={country} />
          <select
            aria-label={t("Your country")}
            value={country?.code ?? ""}
            onChange={(event) => {
              setPickedCountry(event.target.value);
              writeStorage(COUNTRY_KEY, event.target.value);
            }}
            className="absolute inset-0 cursor-pointer text-[16px] opacity-0"
          >
            <option value="">{t("No country")}</option>
            {COUNTRIES.map((option) => (
              <option key={option.code} value={option.code}>
                {option.flag} {option.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex h-11 min-w-0 flex-1 items-center rounded-[14px] bg-cell pe-1 ps-4">
          <input
            ref={inputRef}
            value={body}
            // Empty, the hint keeps the direction of the page.
            dir={body ? "auto" : undefined}
            onChange={(event) => {
              setBody(event.target.value);
              if (error) onClearError();
            }}
            maxLength={CHAT_MAX_LENGTH}
            placeholder={t("Vent here")}
            aria-label={t("Message")}
            autoComplete="off"
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-sub"
          />
          <button
            type="submit"
            disabled={!canSend}
            // Keeps the keyboard up, so the next message can follow at once.
            onMouseDown={(event) => event.preventDefault()}
            aria-label={seconds > 0 ? t("Wait {seconds} seconds", { seconds }) : t("Send")}
            className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-ink text-[13px] font-semibold text-page tabular-nums disabled:bg-fill-strong disabled:text-sub"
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
        className="press mt-1 flex h-8 items-center px-2 text-[13px] text-sub flat:hidden"
      >
        {t("Chatting as")}&nbsp;<span className="font-semibold text-ink">{nickname}</span>
      </button>
    </form>
  );
}

function ChatDrawerComponent({
  open,
  instant,
  onClose,
  onSeen,
  activeUsers,
  defaultCountryCode,
  nickname,
  onClaimNickname,
  onNicknameNeeded,
  onShowPlayer,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  /** Tells which message the visitor has seen last. */
  onSeen: (lastSeq: number) => void;
  activeUsers: number;
  defaultCountryCode: string | null;
  nickname: string | null;
  onClaimNickname: (name: string) => Promise<string | null>;
  onNicknameNeeded: () => void;
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  const t = useT();
  const chat = useChat(open, onNicknameNeeded);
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

  const scrollToBottom = useCallback((behavior: ScrollBehavior) => {
    const list = listRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior });
  }, []);

  // Follow new messages only when the reader is already at the bottom.
  useLayoutEffect(() => {
    const list = listRef.current;
    const newest = chat.messages.at(-1);
    if (!open || !list || !newest) return;
    const newestId = newest.id;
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
  }, [chat.messages, open, scrollToBottom]);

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
    const rows = list.querySelectorAll<HTMLElement>("[role=log] li");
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
      label={t("World chat")}
      header={
        <SheetTitle
          title={t("Chat")}
          subtitle={
            activeUsers > 0
              ? onlineLabel(t, activeUsers)
              : t("The whole world in one room")
          }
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
          {chat.messages.length === 0 && chat.isLoaded ? (
            <div className="m-auto px-8 text-center">
              <p className="board text-[27px] leading-none text-ink">
                {t("Nobody is venting yet")}
              </p>
              <p className="mt-1 text-[15px] text-sub">
                {t("Go first. Roast the AI, not the people.")}
              </p>
            </div>
          ) : (
            <div role="log" aria-label={t("Messages")} className="mt-auto">
              <ul>
                {chat.messages.map((message, index) => (
                  <MessageRow
                    key={message.id}
                    message={message}
                    isOwn={message.name === nickname}
                    isGoingOn={goesOn(message, chat.messages[index - 1])}
                    onShowPlayer={onShowPlayer}
                  />
                ))}
              </ul>
            </div>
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
          {t("New messages")}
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
