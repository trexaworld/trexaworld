"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ChevronRight, Loader2, Zap } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { useT } from "@/components/LanguageProvider";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { BOOST_MINUTES, BOOST_PACE_SECONDS, COMMENT_MAX_LENGTH, isRealComment } from "@/lib/boost";
import { POST_TEXT, POST_URL, X_HANDLE } from "@/lib/brand";
import { COOLDOWN_SECONDS } from "@/lib/complaints";
import {
  AWAY_MS,
  readPendingComment,
  savePendingComment,
  type PendingComment,
} from "@/lib/pendingComment";
import { findReadyAnswer, markReadyAnswer, pickReadyAnswer } from "@/lib/readyAnswers";
import { commentOnX } from "@/lib/share";

/** What it is worth, without a word: the wait, before and after. */
function Speed() {
  return (
    <div
      aria-hidden="true"
      dir="ltr"
      className="flex flat:hidden h-[76px] items-center justify-center gap-4 rounded-[18px] bg-cell"
    >
      <span className="board text-[44px] leading-none text-sub line-through decoration-[4px]">
        {COOLDOWN_SECONDS}
        <span className="normal-case">s</span>
      </span>
      <ArrowRight className="h-7 w-7 text-sub" strokeWidth={3} />
      <span className="flex items-center gap-1.5 board text-[56px] leading-none text-ink">
        <Zap className="h-8 w-8 fill-current text-gold" strokeWidth={2} />
        <span>
          {BOOST_PACE_SECONDS}
          <span className="normal-case">s</span>
        </span>
      </span>
    </div>
  );
}

const SAID_BEFORE = "You said that before. Think of something new.";

/**
 * A comment under our post on X makes attacks faster for a while. It is written
 * here and posted there; once they are back it is in the chat and they are fast.
 */
export function CommentSheet({
  open,
  onClose,
  onComment,
}: {
  open: boolean;
  onClose: () => void;
  /** Says what went wrong, or null. */
  onComment: (text: string) => Promise<string | null>;
}) {
  const t = useT();
  /** Set from the moment X was opened. */
  const [pending, setPending] = useState<PendingComment | null>(readPendingComment);
  const suggest = useCallback(() => {
    const answer = pickReadyAnswer();
    return answer ? t(answer) : "";
  }, [t]);
  const [draft, setDraft] = useState(() => pending?.text ?? suggest());
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isBusy = useRef(false);
  const note = useRef<HTMLParagraphElement>(null);
  // Below the edge of a small phone, a refusal would look like a dead button.
  useEffect(() => {
    if (error) note.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);

  const change = (next: PendingComment | null) => {
    savePendingComment(next);
    setPending(next);
  };

  const openX = () => {
    const text = draft.trim();
    if (isSending) return;
    if (!findReadyAnswer(text, t) && !isRealComment(text)) {
      setError("Write a little more.");
      return;
    }
    setError(null);
    // First: X may take the place of this page.
    change({ text, at: Date.now() });
    commentOnX(text);
  };

  const finish = useCallback(
    async (text: string) => {
      if (isBusy.current) return;
      isBusy.current = true;
      setError(null);
      setIsSending(true);
      // A ready one goes out in English, so the chat shows it in every language.
      const ready = findReadyAnswer(text, t);
      const problem = await onComment(ready ?? text);
      isBusy.current = false;
      setIsSending(false);
      setError(problem);
      if (ready && (!problem || problem === SAID_BEFORE)) markReadyAnswer(ready);
      if (problem) return;
      savePendingComment(null);
      setPending(null);
      setDraft(suggest());
    },
    [onComment, suggest, t],
  );

  // Back from X: no second button to find. Once only, the button is there for the rest.
  const triedAt = useRef(0);
  useEffect(() => {
    if (!open || !pending) return;
    const check = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      if (triedAt.current === pending.at || Date.now() - pending.at < AWAY_MS) return;
      triedAt.current = pending.at;
      void finish(pending.text);
    };
    const timer = window.setTimeout(check, 300);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [finish, open, pending]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!pending) return openX();
    if (!findReadyAnswer(draft.trim(), t) && !isRealComment(draft)) return setError("Write a little more.");
    if (Date.now() - pending.at < AWAY_MS) return setError("Post your comment on X first.");
    void finish(draft.trim());
  };
  const close = () => {
    change(null);
    setError(null);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      label={t("Attack faster")}
      header={
        <SheetTitle
          title={t("Attack faster")}
          subtitle={t("Every {seconds} seconds instead of {usual}, for {minutes} minutes", {
            seconds: BOOST_PACE_SECONDS,
            usual: COOLDOWN_SECONDS,
            minutes: BOOST_MINUTES,
          })}
        />
      }
    >
      <SheetBody className="pt-2 pb-5">
        <Speed />
        <form onSubmit={submit} className="mt-2.5 rounded-[18px] bg-cell p-4">
          <label htmlFor="comment" className="block board text-[32px] leading-[0.95] text-balance text-ink normal-case">
            {t("Why is Anthropic Misanthropic?")}
          </label>
          <a
            href={POST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="press mt-3 flex min-h-[64px] items-center gap-3 rounded-[14px] bg-fill-strong px-3.5 py-2.5 text-start"
          >
            <BrandLogo size={36} className="shrink-0 rounded-full" />
            <span lang="en" dir="ltr" className="min-w-0 flex-1">
              <span className="block text-[13px] leading-snug text-sub">@{X_HANDLE}</span>
              <span className="line-clamp-2 text-[15px] leading-snug text-ink">{POST_TEXT}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-sub rtl:rotate-180" strokeWidth={2.6} />
          </a>
          <input
            id="comment"
            value={draft}
            dir={draft ? "auto" : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            // Their own words take the place of the ready ones.
            onFocus={(event) => event.target.select()}
            maxLength={COMMENT_MAX_LENGTH}
            placeholder={t("Because…")}
            autoComplete="off"
            enterKeyHint="send"
            className="mt-3 h-[52px] w-full rounded-[14px] bg-fill-strong px-4 text-[17px] text-ink outline-none placeholder:text-sub"
          />
          <button
            type="submit"
            disabled={isSending || !draft.trim()}
            className="press attack-button mt-2.5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[18px] px-4 text-[18px] font-bold text-white disabled:opacity-55"
          >
            {isSending ? (
              <Loader2 aria-label={t("Saving")} className="h-5 w-5 animate-spin" />
            ) : pending ? (
              <>
                <Zap aria-hidden="true" className="h-[18px] w-[18px] fill-current" strokeWidth={2} />
                {t("I commented")}
              </>
            ) : (
              <>
                <XLogo className="h-[18px] w-[18px]" />
                {t("Comment on X")}
              </>
            )}
          </button>
          {pending && !isSending ? (
            <button
              type="button"
              onClick={openX}
              className="press mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[18px] bg-fill-strong px-4 text-[16px] font-semibold text-ink"
            >
              <XLogo className="h-4 w-4" />
              {t("Comment on X")}
            </button>
          ) : null}
          <p
            ref={note}
            role={error ? "alert" : undefined}
            className={`mt-3 scroll-mb-6 text-center text-[13px] text-pretty ${error ? "font-semibold text-accent-text" : "text-sub"}`}
          >
            {t(error ?? "Post it on X, then come back here. It shows up in the chat too.")}
          </p>
        </form>
      </SheetBody>
    </Sheet>
  );
}
export default CommentSheet;
