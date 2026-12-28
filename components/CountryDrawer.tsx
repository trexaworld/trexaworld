"use client";

import { memo, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";

import { CooldownText } from "@/components/CooldownText";
import { Sheet, SheetBody } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import { X_HANDLE } from "@/lib/brand";
import {
  COMPLAINT_REASONS,
  COOLDOWN_HOURS,
  NOTE_MAX_LENGTH,
  OWN_REASON,
  type ComplaintReasonId,
} from "@/lib/complaints";
import { postOnX } from "@/lib/share";
import { formatCompactNumber } from "@/lib/utils";

export interface CountryDrawerProps {
  country: CountryDefinition | null;
  votes: number;
  rank: number;
  /** This week's complaints from this country, by reason. */
  reasonCounts: Readonly<Record<string, number>>;
  /** One line about the race, e.g. "3 more to pass Germany". */
  standing: string;
  canVote: boolean;
  nextVoteAt: string | null;
  isSubmitting: boolean;
  hasCertificate: boolean;
  onClose: () => void;
  onFile: (
    country: CountryDefinition,
    reason: ComplaintReasonId,
    note: string | null,
  ) => void;
  onShowCertificate: () => void;
}

function CountryDrawerComponent({
  country: selected,
  votes,
  rank,
  reasonCounts,
  standing,
  canVote,
  nextVoteAt,
  isSubmitting,
  hasCertificate,
  onClose,
  onFile,
  onShowCertificate,
}: CountryDrawerProps) {
  const [reason, setReason] = useState<ComplaintReasonId | null>(null);
  const [note, setNote] = useState("");
  const noteRef = useRef<HTMLInputElement | null>(null);
  const isOwn = reason === OWN_REASON.id;
  const isReady = reason !== null && (!isOwn || note.trim().length > 0);
  // Keep showing the last country while the sheet slides away.
  const [shown, setShown] = useState({ country: selected, votes, rank, standing });
  if (
    selected &&
    (shown.country !== selected ||
      shown.votes !== votes ||
      shown.rank !== rank ||
      shown.standing !== standing)
  ) {
    setShown({ country: selected, votes, rank, standing });
  }
  const country = selected ?? shown.country;
  // Most common first. Fixed while the card is open, so nothing jumps away from
  // a finger when a complaint arrives; the numbers themselves stay live.
  const [order, setOrder] = useState<{
    code: string | null;
    reasons: readonly (typeof COMPLAINT_REASONS)[number][];
  }>({ code: null, reasons: COMPLAINT_REASONS });
  if (order.code !== (selected?.code ?? null)) {
    setOrder({
      code: selected?.code ?? null,
      reasons: selected
        ? COMPLAINT_REASONS.toSorted(
            (a, b) => (reasonCounts[b.id] ?? 0) - (reasonCounts[a.id] ?? 0),
          )
        : order.reasons,
    });
  }
  if (!country) return null;

  const ranked = [...COMPLAINT_REASONS, OWN_REASON]
    .filter(({ id }) => (reasonCounts[id] ?? 0) > 0)
    .sort((a, b) => (reasonCounts[b.id] ?? 0) - (reasonCounts[a.id] ?? 0));

  const shareCountry = () => {
    const place =
      shown.rank > 0
        ? `${country.flag} ${country.name} is the #${shown.rank} angriest country at the Global Complaint Department.`
        : `${country.flag} ${country.name} has zero complaints about Anthropic this week. Suspicious.`;
    postOnX(`${place}\n\nFix the ranking: @${X_HANDLE}`);
  };

  return (
    <Sheet
      open={selected !== null}
      onClose={onClose}
      label={`Complain from ${country.name}`}
      side="right"
      isClear
      header={
        <div className="flex items-center gap-3.5">
          <span className="text-[46px] leading-none" aria-hidden="true">
            {country.flag}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[24px] leading-tight font-bold tracking-[-0.022em] text-ink">
              {country.name}
            </h2>
            <p className="truncate text-[15px] text-sub tabular-nums">
              {selected ? standing : shown.standing}
            </p>
          </div>
          <div className="shrink-0 text-right leading-none tabular-nums">
            <p className="text-[24px] font-bold tracking-[-0.022em] text-ink">
              {formatCompactNumber(selected ? votes : shown.votes)}
            </p>
            <p className="mt-1.5 text-[13px] text-sub">
              {(selected ? rank : shown.rank) > 0
                ? `Rank #${selected ? rank : shown.rank}`
                : "Unranked"}
            </p>
          </div>
        </div>
      }
    >
      {canVote ? (
        <>
          <SheetBody className="pb-1">
            <p className="px-4 pb-1.5 text-[13px] text-sub">
              One complaint every {COOLDOWN_HOURS} hours, so choose well.
            </p>
            <ul
              role="radiogroup"
              aria-label="Reason"
              className="group-list"
            >
              {order.reasons.map((option) => (
                <li key={option.id} role="none">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={reason === option.id}
                    onClick={() => setReason(option.id)}
                    className="row"
                  >
                    <span className="w-[30px] text-center text-[24px] leading-none">
                      {option.emoji}
                    </span>
                    <span className="min-w-0 flex-1 text-[17px] leading-snug text-ink">
                      {option.label}
                    </span>
                    {reasonCounts[option.id] ? (
                      <span className="text-[17px] text-sub tabular-nums">
                        {formatCompactNumber(reasonCounts[option.id] ?? 0)}
                      </span>
                    ) : null}
                    {reason === option.id ? (
                      <Check
                        className="h-5 w-5 shrink-0 text-accent-text"
                        strokeWidth={2.6}
                      />
                    ) : null}
                  </button>
                </li>
              ))}
              <li role="none">
                {/* The field exists from the start, so the tap can focus it and
                    iOS opens the keyboard straight away. */}
                <div
                  className="row"
                  onClick={() => {
                    setReason(OWN_REASON.id);
                    noteRef.current?.focus();
                  }}
                >
                  <span className="w-[30px] text-center text-[24px] leading-none">
                    {OWN_REASON.emoji}
                  </span>
                  <input
                    ref={noteRef}
                    value={note}
                    onFocus={() => setReason(OWN_REASON.id)}
                    onChange={(event) => {
                      setReason(OWN_REASON.id);
                      setNote(event.target.value);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    maxLength={NOTE_MAX_LENGTH}
                    placeholder="Write your own"
                    aria-label="Write your own reason"
                    autoComplete="off"
                    enterKeyHint="done"
                    className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-sub"
                  />
                  {isOwn ? (
                    <span className="text-[13px] text-sub tabular-nums">
                      {NOTE_MAX_LENGTH - note.length}
                    </span>
                  ) : reasonCounts[OWN_REASON.id] ? (
                    <span className="text-[17px] text-sub tabular-nums">
                      {formatCompactNumber(reasonCounts[OWN_REASON.id] ?? 0)}
                    </span>
                  ) : null}
                </div>
              </li>
            </ul>
          </SheetBody>
          <div className="flex shrink-0 gap-2.5 p-4">
            <button
              type="button"
              onClick={shareCountry}
              aria-label={`Post about ${country.name} on X`}
              className="press flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-fill text-ink hover:bg-fill-strong"
            >
              <XLogo className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={!isReady || isSubmitting}
              onClick={() =>
                reason && onFile(country, reason, isOwn ? note.trim() : null)
              }
              className="press flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-hover disabled:bg-fill disabled:text-sub"
            >
              {isSubmitting ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-label="Filing" />
              ) : isReady ? (
                "File complaint"
              ) : isOwn ? (
                "Write your reason"
              ) : (
                "Pick a reason"
              )}
            </button>
          </div>
        </>
      ) : (
        <SheetBody className="pt-4 text-center">
          <p className="text-[20px] leading-snug font-bold tracking-[-0.02em] text-ink">
            You&apos;ve reached your complaint limit.
          </p>
          <p className="mt-1 text-[15px] text-sub">
            Annoying, isn&apos;t it? You can be mad again in
          </p>
          <p className="mt-4 text-[44px] leading-none font-bold tracking-tight text-accent-text tabular-nums">
            <CooldownText endsAt={nextVoteAt} />
          </p>
          {hasCertificate ? (
            <button
              type="button"
              onClick={onShowCertificate}
              className="press mt-7 min-h-[52px] w-full rounded-full bg-fill text-[17px] font-semibold text-ink hover:bg-fill-strong"
            >
              Show my certificate
            </button>
          ) : null}
          <button
            type="button"
            onClick={shareCountry}
            className="press mt-2.5 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-fill text-[17px] font-semibold text-ink hover:bg-fill-strong"
          >
            <XLogo className="h-[18px] w-[18px]" />
            Post {country.name} on X
          </button>
          {ranked.length > 0 ? (
            <section className="mt-6 text-left">
              <h3 className="px-4 pb-1.5 text-[13px] text-sub">
                What {country.name} complains about
              </h3>
              <ol className="group-list">
                {ranked.map((option) => (
                  <li key={option.id} className="row !cursor-default">
                    <span className="w-[30px] text-center text-[24px] leading-none">
                      {option.emoji}
                    </span>
                    <span className="min-w-0 flex-1 text-[17px] leading-snug text-ink">
                      {option.label}
                    </span>
                    <span className="text-[17px] text-sub tabular-nums">
                      {formatCompactNumber(reasonCounts[option.id] ?? 0)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </SheetBody>
      )}
    </Sheet>
  );
}

export const CountryDrawer = memo(CountryDrawerComponent);
export default CountryDrawer;
