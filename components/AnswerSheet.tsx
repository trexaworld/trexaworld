"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ChevronRight, Loader2, Zap } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { useT } from "@/components/LanguageProvider";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { ANSWER_MAX_LENGTH, ANSWER_MINUTES, ANSWER_PACE_SECONDS, isRealAnswer } from "@/lib/boost";
import { COIN_TICKER } from "@/lib/brand";
import { COOLDOWN_SECONDS } from "@/lib/complaints";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import { markReadyAnswer, pickReadyAnswers, type ReadyAnswer } from "@/lib/readyAnswers";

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
          {ANSWER_PACE_SECONDS}
          <span className="normal-case">s</span>
        </span>
      </span>
    </div>
  );
}

/** One question. Whoever answers it attacks faster for a while, right away. */
export function AnswerSheet({
  open,
  onClose,
  onAnswer,
  onHolderClick,
}: {
  open: boolean;
  onClose: () => void;
  /** Says what went wrong, or null. */
  onAnswer: (text: string) => Promise<string | null>;
  onHolderClick: () => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** The ready answer on its way, or "" for their own words. */
  const [sending, setSending] = useState<string | null>(null);
  const isSending = sending !== null;
  const note = useRef<HTMLParagraphElement>(null);
  // Below the edge of a small phone, a refusal would look like a dead button.
  useEffect(() => {
    if (error) note.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);
  const [ready, setReady] = useState(pickReadyAnswers);

  const post = async (text: string, isReady = false) => {
    setError(null);
    setSending(isReady ? text : "");
    const problem = await onAnswer(text);
    setSending(null);
    setError(problem);
    return problem;
  };
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (isSending || !draft.trim()) return;
    if (!isRealAnswer(draft)) {
      setError("Write a little more.");
      return;
    }
    if (!(await post(draft.trim()))) setDraft("");
  };
  const sendReady = async (answer: ReadyAnswer) => {
    if (isSending) return;
    const problem = await post(answer, true);
    if (problem && problem !== "You said that before. Think of something new.") return;
    markReadyAnswer(answer);
    setReady(pickReadyAnswers());
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Attack faster")}
      header={
        <SheetTitle
          title={t("Attack faster")}
          subtitle={t("Every {seconds} seconds instead of 30, for {minutes} minutes", {
            seconds: ANSWER_PACE_SECONDS,
            minutes: ANSWER_MINUTES,
          })}
        />
      }
    >
      <SheetBody className="pt-2 pb-5">
        <Speed />
        <form onSubmit={(event) => void send(event)} className="mt-2.5 rounded-[18px] bg-cell p-4">
          <label htmlFor="answer" className="block board text-[32px] leading-[0.95] text-balance text-ink normal-case">
            {t("Why is Anthropic Misanthropic?")}
          </label>
          {ready.length ? (
            <div className="mt-3 flex flex-col gap-2">
              {ready.map((answer) => (
                <button
                  key={answer}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendReady(answer)}
                  className="ready-answer press flex min-h-[48px] w-full items-center gap-2.5 rounded-[14px] bg-fill-strong px-4 py-2 text-start text-[16px] leading-snug font-semibold text-ink disabled:opacity-55"
                >
                  {sending === answer ? (
                    <Loader2 aria-label={t("Saving")} className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Zap aria-hidden="true" className="h-4 w-4 shrink-0 fill-current text-gold" strokeWidth={2} />
                  )}
                  {t(answer)}
                </button>
              ))}
            </div>
          ) : null}
          <input
            id="answer"
            value={draft}
            dir={draft ? "auto" : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            maxLength={ANSWER_MAX_LENGTH}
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
            {sending === "" ? (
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
        <button
          type="button"
          onClick={onHolderClick}
          className="press mt-2.5 flex min-h-[64px] w-full items-center gap-3 rounded-[18px] bg-cell px-4 py-2.5 text-start"
        >
          <BrandLogo size={40} className="shrink-0 rounded-full" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] leading-snug font-semibold text-ink">
              {t("Holders attack faster")}
            </span>
            <span className="block text-[13px] leading-snug text-sub">
              {t("Hold ${usd} of {coin} and attack every {seconds} seconds", {
                usd: HOLDER_MIN_USD,
                coin: COIN_TICKER,
                seconds: HOLDER_COOLDOWN_SECONDS,
              })}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-sub rtl:rotate-180" strokeWidth={2.6} />
        </button>
      </SheetBody>
    </Sheet>
  );
}
export default AnswerSheet;
