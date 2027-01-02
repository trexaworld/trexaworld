"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Loader2, Zap } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { BOOST_MINUTES, BOOST_PACE_SECONDS, COMMENT_MAX_LENGTH, isRealComment } from "@/lib/boost";
import { COOLDOWN_SECONDS } from "@/lib/complaints";
import { findReadyAnswer, markReadyAnswer, pickReadyAnswer } from "@/lib/readyAnswers";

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

/** One question. Its answer goes to the chat, and attacks are faster for a while. */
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
  const suggest = () => {
    const answer = pickReadyAnswer();
    return answer ? t(answer) : "";
  };
  const [draft, setDraft] = useState(suggest);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const note = useRef<HTMLParagraphElement>(null);
  // Below the edge of a small phone, a refusal would look like a dead button.
  useEffect(() => {
    if (error) note.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (isSending || !text) return;
    // A ready one goes out in English, so the chat shows it in every language.
    const ready = findReadyAnswer(text, t);
    if (!ready && !isRealComment(text)) {
      setError("Write a little more.");
      return;
    }
    setError(null);
    setIsSending(true);
    const problem = await onComment(ready ?? text);
    setIsSending(false);
    setError(problem);
    if (ready && (!problem || problem === SAID_BEFORE)) markReadyAnswer(ready);
    if (!problem) setDraft(suggest());
  };
  const close = () => {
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
        <form onSubmit={(event) => void submit(event)} className="mt-2.5 rounded-[18px] bg-cell p-4">
          <label htmlFor="comment" className="block board text-[32px] leading-[0.95] text-balance text-ink normal-case">
            {t("Why is Anthropic Misanthropic?")}
          </label>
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
            ) : (
              <>
                <Zap aria-hidden="true" className="h-[18px] w-[18px] fill-current" strokeWidth={2} />
                {t("Answer and speed up")}
              </>
            )}
          </button>
          <p
            ref={note}
            role={error ? "alert" : undefined}
            className={`mt-3 scroll-mb-6 text-center text-[13px] text-pretty ${error ? "font-semibold text-accent-text" : "text-sub"}`}
          >
            {t(error ?? "Everyone sees your answer in the chat.")}
          </p>
        </form>
      </SheetBody>
    </Sheet>
  );
}
export default CommentSheet;
