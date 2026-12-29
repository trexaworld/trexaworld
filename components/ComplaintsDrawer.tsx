"use client";

import { memo, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { CooldownText } from "@/components/CooldownText";
import { ComplaintRanking } from "@/components/ComplaintRanking";
import { Segments } from "@/components/Segments";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import {
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";
import {
  COMPLAINT_REASONS,
  getComplaintReason,
  NOTE_MAX_LENGTH,
  OWN_REASON,
  type ComplaintReasonId,
} from "@/lib/complaints";
import { cn, formatCompactNumber, formatRelativeTime } from "@/lib/utils";
import type { VoteEvent } from "@/lib/voteStore";

const VIEWS = [
  { id: "complain", label: "Complain" },
  { id: "ranking", label: "Ranking" },
] as const;
type ComplainView = (typeof VIEWS)[number]["id"];

const NO_COUNTS: Readonly<Record<string, number>> = {};

const LatestComplaint = memo(function LatestComplaint({
  event,
}: {
  event: VoteEvent;
}) {
  const t = useT();
  const country = getCountryByCode(event.countryCode);
  if (!country) return null;
  const reason = getComplaintReason(event.reason);
  const origin = event.originCode && getCountryByCode(event.originCode);
  return (
    <li className="cv-row flex items-start gap-3.5 px-4 py-3.5">
      <span className="text-[26px] leading-none"><Flag country={country} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[17px] leading-snug text-pretty break-words text-ink">
          {event.note ? `“${event.note}”` : t(reason?.label ?? "Filed a complaint")}
        </p>
        <p className="mt-0.5 text-[13px] text-sub">
          {event.name ? `${event.name}, ${country.name}` : country.name}
          {origin
            ? `, ${t("connected from {country}", { country: `${origin.flag} ${origin.name}` })}`
            : ""}
        </p>
      </div>
      <span className="shrink-0 pt-0.5 text-[13px] text-sub tabular-nums">
        {formatRelativeTime(t, event.votedAt)}
      </span>
    </li>
  );
});

/** Pick what went wrong, send it, watch it being ignored. */
function ComplaintsDrawerComponent({
  open,
  instant,
  onClose,
  country,
  originCode,
  events,
  reasonsByCountry,
  nextComplaintAt,
  isBusy,
  hasCertificate,
  onChangeCountry,
  onFile,
  onShowCertificate,
  onSelectCountry,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  country: CountryDefinition | null;
  /** Where they are connected from, when that is another country. */
  originCode: string | null;
  events: readonly VoteEvent[];
  reasonsByCountry: Readonly<Record<string, Record<string, number>>>;
  nextComplaintAt: string | null;
  isBusy: boolean;
  hasCertificate: boolean;
  onChangeCountry: () => void;
  /** Calls back once the complaint is in. */
  onFile: (
    country: CountryDefinition,
    reason: ComplaintReasonId,
    note: string | null,
    onFiled: () => void,
  ) => void;
  onShowCertificate: () => void;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const located = originCode && getCountryByCode(originCode);
  const [view, setView] = useState<ComplainView>("complain");
  const [reason, setReason] = useState<ComplaintReasonId | null>(null);
  const [note, setNote] = useState("");
  const isOwn = reason === OWN_REASON.id;
  const isReady = reason !== null && (!isOwn || note.trim().length > 0);

  const counts = (country && reasonsByCountry[country.code]) || NO_COUNTS;
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  // Most common first. Fixed while the page is open, so nothing jumps away from
  // a finger; the numbers themselves stay live.
  const orderKey = `${open}${country?.code}`;
  const sorted = () =>
    COMPLAINT_REASONS.toSorted((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
  const [order, setOrder] = useState(() => ({ key: orderKey, reasons: sorted() }));
  if (order.key !== orderKey) setOrder({ key: orderKey, reasons: sorted() });

  const send = () => {
    if (!country) {
      onChangeCountry();
      return;
    }
    if (!reason) return;
    onFile(country, reason, isOwn ? note.trim() : null, () => {
      setReason(null);
      setNote("");
    });
  };

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label={t("Complaints")}
      header={
        <div className="flex items-start justify-between gap-3">
          <SheetTitle
            title={t("Complain")}
            subtitle={
              total > 0
                ? t("{n} from {country}, all ignored", {
                    n: total,
                    country: country?.name ?? "",
                  })
                : t("What did Anthropic do?")
            }
          />
          <button
            type="button"
            onClick={onChangeCountry}
            aria-label={
              country ? t("{country}. Change country", { country: country.name })
                : t("Choose your country")
            }
            className="press flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-fill pr-3 pl-3.5 text-[15px] font-semibold text-ink hover:bg-fill-strong"
          >
            <span className="text-[24px] leading-none"><Flag country={country} /></span>
            <ChevronDown className="h-4 w-4 text-sub" strokeWidth={2.6} />
          </button>
        </div>
      }
    >
      <SheetBody isTab>
        <Segments label={t("Complaints")} options={VIEWS} value={view} onChange={setView} />
        {view === "ranking" ? (
          <ComplaintRanking
            reasonsByCountry={reasonsByCountry}
            onSelectCountry={onSelectCountry}
          />
        ) : (
          <>
        <div
          role="radiogroup"
          aria-label={t("What went wrong")}
          className="grid grid-cols-2 gap-2.5"
        >
          {order.reasons.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={reason === option.id}
              onClick={() => setReason(option.id)}
              className={cn(
                "press relative flex min-h-[96px] flex-col items-start justify-between gap-2 rounded-[22px] p-3.5 text-left",
                reason === option.id
                  ? "bg-accent text-white"
                  : "bg-cell text-ink",
              )}
            >
              <span className="text-[26px] leading-none">{option.emoji}</span>
              <span className="text-[15px] leading-tight font-semibold">
                {t(option.label)}
              </span>
              {counts[option.id] ? (
                <span className="absolute top-4 right-4 text-[15px] font-semibold tabular-nums opacity-60">
                  {formatCompactNumber(counts[option.id] ?? 0)}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <label
          className={cn(
            "mt-2.5 flex min-h-[56px] cursor-text items-center gap-3 rounded-[22px] bg-cell px-4 ring-2 ring-inset",
            isOwn ? "ring-accent" : "ring-transparent",
          )}
        >
          <input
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
            placeholder={t("Or say it yourself")}
            aria-label={t("Write your own complaint")}
            autoComplete="off"
            enterKeyHint="done"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-sub"
          />
          {isOwn ? (
            <span className="text-[13px] text-sub tabular-nums">
              {NOTE_MAX_LENGTH - note.length}
            </span>
          ) : null}
        </label>
        <button
          type="button"
          disabled={nextComplaintAt !== null || isBusy || (country !== null && !isReady)}
          onClick={send}
          className="press mt-2.5 flex min-h-[54px] w-full items-center justify-center rounded-full bg-accent px-5 text-[17px] font-semibold text-white tabular-nums hover:bg-accent-hover disabled:bg-fill disabled:text-sub"
        >
          {isBusy ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-label={t("Sending")} />
          ) : nextComplaintAt ? (
            <span>
              {t.rich("Complain again in {time}", {
                time: <CooldownText endsAt={nextComplaintAt} />,
              })}
            </span>
          ) : country ? (
            t("Send from {country}", { country: country.name })
          ) : (
            t("Choose your country")
          )}
        </button>
        {located ? (
          <p className="mt-2.5 text-center text-[13px] text-sub">
            {t("Everyone will see you are connected from {country}", {
              country: `${located.flag} ${located.name}`,
            })}
          </p>
        ) : null}
        {hasCertificate ? (
          <button
            type="button"
            onClick={onShowCertificate}
            className="press mt-1 min-h-[44px] w-full rounded-full text-[15px] text-accent-text"
          >
            {t("Show my certificate")}
          </button>
        ) : null}

        {events.length > 0 ? (
          <section className="mt-6">
            <h3 className="px-1 pb-2.5 text-[20px] font-bold tracking-[-0.02em] text-ink">
              {t("Just ignored")}
            </h3>
            <ul className="divide-y divide-line overflow-hidden rounded-[22px] bg-cell">
              {events.map((event) => (
                <LatestComplaint key={event.id} event={event} />
              ))}
            </ul>
          </section>
        ) : null}
          </>
        )}
      </SheetBody>
    </Sheet>
  );
}

export const ComplaintsDrawer = memo(
  ComplaintsDrawerComponent,
  // A closed panel has nothing to redraw; it catches up as it opens.
  (before, after) => !before.open && !after.open,
);
export default ComplaintsDrawer;
