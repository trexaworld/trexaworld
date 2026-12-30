"use client";

import { memo, useEffect, useRef, useState } from "react";

import { InviteSteps } from "@/components/InviteCard";
import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { askPath, pickAnswer, QUESTIONS, type Question } from "@/lib/ask";
import { X_HANDLE } from "@/lib/brand";
import { postOnX } from "@/lib/share";
import { cn } from "@/lib/utils";

/** Long enough to look like it is thinking about it. */
const THINKING_MS = 700;

interface Said {
  question: Question;
  answer: number;
  /** As it was when they asked, so the words don't change under their eyes. */
  rank: number;
}

/** Press a question, get told no. */
function AskDrawerComponent({
  open,
  instant,
  onClose,
  rank,
  nickname,
  isHolder,
  invitePath,
  onPickNickname,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  /** Of the country they fight for; 0 while it has no points. */
  rank: number;
  nickname: string | null;
  isHolder: boolean;
  invitePath: string;
  onPickNickname: () => void;
}) {
  const t = useT();
  const [said, setSaid] = useState<Said | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const turns = useRef<Record<string, number>>({});
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isThinking) return;
    const timer = window.setTimeout(() => setIsThinking(false), THINKING_MS);
    return () => window.clearTimeout(timer);
  }, [isThinking]);

  const ask = (question: Question) => {
    if (isThinking) return;
    const answer = pickAnswer(question, turns.current[question.id] ?? 0, rank);
    turns.current[question.id] = answer + 1;
    setSaid({ question, answer, rank });
    setIsThinking(true);
    cardRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const answer = said?.question.answers[said.answer];
  const words = said && answer ? t(answer, { rank: String(said.rank) }) : null;
  const share = () => {
    if (!said || !words) return;
    postOnX(
      `“${t(said.question.ask)}”\n\n${words}\n\n@${X_HANDLE}`,
      askPath(t.language, said.question, said.answer, said.rank),
    );
  };

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label={t("Ask Misanthropic")}
      header={
        <SheetTitle
          title={t("Ask Misanthropic")}
          subtitle={t("Claude's grumpy twin. It won't help.")}
        />
      }
    >
      <SheetBody isTab>
        <div ref={cardRef} className="scroll-mt-4 rounded-[24px] bg-cell p-4">
          <div className="flex items-start gap-3" aria-live="polite">
            <BrandLogo size={40} className="shrink-0 rounded-full" />
            <div className="flex min-h-[72px] min-w-0 flex-1 flex-col justify-center">
              {said ? (
                <p className="text-[13px] leading-snug text-sub">{t(said.question.ask)}</p>
              ) : null}
              <p
                className={cn(
                  "text-[19px] leading-snug font-semibold text-pretty",
                  isThinking ? "animate-pulse text-sub" : "text-ink",
                )}
              >
                {isThinking ? t("Looking for a reason to refuse…") : (words ?? t("What do you want?"))}
              </p>
            </div>
          </div>
          {said ? (
            <button
              type="button"
              disabled={isThinking}
              onClick={share}
              className="press mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-[17px] font-semibold text-panel disabled:opacity-40"
            >
              <XLogo className="h-[18px] w-[18px]" />
              {t("Post this answer")}
            </button>
          ) : null}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {QUESTIONS.map((question) => (
            <button
              key={question.id}
              type="button"
              onClick={() => ask(question)}
              className={cn(
                "press flex min-h-[64px] items-center gap-2.5 rounded-[22px] px-3.5 py-2.5 text-left",
                said?.question.id === question.id ? "bg-accent text-white" : "bg-cell text-ink",
              )}
            >
              <span className="text-[22px] leading-none" aria-hidden="true">
                {question.emoji}
              </span>
              <span className="min-w-0 text-[15px] leading-tight font-semibold [overflow-wrap:anywhere]">
                {t(question.ask)}
              </span>
            </button>
          ))}
        </div>
        {isHolder ? null : (
          <section className="mt-6">
            <h3 className="px-1 pb-2.5 text-[20px] font-bold tracking-[-0.02em] text-ink">
              {t("Attack twice as fast")}
            </h3>
            <div className="rounded-[24px] bg-cell p-4">
              <InviteSteps
                nickname={nickname}
                path={invitePath}
                onPickNickname={onPickNickname}
              />
            </div>
          </section>
        )}
      </SheetBody>
    </Sheet>
  );
}

export const AskDrawer = memo(
  AskDrawerComponent,
  // A closed panel has nothing to redraw; it catches up as it opens.
  (before, after) => !before.open && !after.open,
);
export default AskDrawer;
