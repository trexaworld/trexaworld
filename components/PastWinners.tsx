import { memo } from "react";
import { ChevronRight, Crown } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { getCountryByCode } from "@/data/countries";
import type { RoundWinner } from "@/lib/rounds";
import { cn } from "@/lib/utils";

const WINNERS_SHOWN = 5;

/** Who won the last hours, newest first; opens the whole list. */
function PastWinnersComponent({
  winners,
  onOpen,
  className,
}: {
  /** Newest first. */
  winners: readonly RoundWinner[];
  onOpen: () => void;
  className?: string;
}) {
  const t = useT();
  const wonAt = new Intl.DateTimeFormat(t.language, { hour: "numeric" });
  const past = winners
    .slice(0, WINNERS_SHOWN)
    .flatMap(({ startsAt, countryCode }) => {
      const country = getCountryByCode(countryCode);
      return country ? [{ startsAt, country }] : [];
    });
  if (past.length === 0) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t("Past winners")}: ${past.map(({ country }) => country.name).join(", ")}`}
      className={cn(
        "press flex h-12 items-center gap-1.5 text-[13px] leading-none text-sub",
        className,
      )}
    >
      <span className="flex flex-1 items-center font-semibold whitespace-nowrap text-ink">
        {past.length === 1 ? t("Last winner") : t("Past winners")}
        <ChevronRight className="h-3.5 w-3.5 text-sub" strokeWidth={2.6} />
      </span>
      {past.map(({ startsAt, country }, index) => (
        <span
          key={startsAt}
          className={cn(
            "flex w-9 shrink-0 flex-col items-center gap-1",
            index > 3 && "max-[350px]:hidden",
          )}
        >
          <span className="text-[20px]">
            <Flag country={country} />
          </span>
          {/* The hour it won, as the visitor's clock says it. */}
          <span className="text-[11px] whitespace-nowrap tabular-nums">
            {wonAt.format(Date.parse(startsAt))}
          </span>
        </span>
      ))}
    </button>
  );
}

const BEFORE_SHOWN = 4;

/** The same in one line, for the main screen of a phone. */
function WinnersLineComponent({
  winners,
  onOpen,
}: {
  /** Newest first. */
  winners: readonly RoundWinner[];
  onOpen: () => void;
}) {
  const t = useT();
  const [last, ...before] = winners.slice(0, BEFORE_SHOWN + 1).flatMap(({ startsAt, countryCode }) => {
    const country = getCountryByCode(countryCode);
    return country ? [{ startsAt, country }] : [];
  });
  if (!last) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="press pointer-events-auto relative flex h-8 w-full items-center gap-1.5 rounded-[11px] bg-cell px-2.5 text-[13px] leading-none text-sub after:absolute after:-inset-y-1 after:inset-x-0"
    >
      <Crown aria-hidden="true" className="h-4 w-4 shrink-0 text-gold-text" strokeWidth={2.6} />
      <span className="shrink-0">{t("Last winner")}</span>
      <span className="shrink-0 text-[17px]"><Flag country={last.country} /></span>
      <span className="min-w-0 truncate py-1 font-semibold text-ink">{last.country.name}</span>
      <span className="ms-auto flex shrink-0 items-center gap-1 ps-1 text-[16px]">
        {before.map(({ startsAt, country }, index) => (
          <span key={startsAt} className={cn("opacity-75", index > 1 && "max-[350px]:hidden")}>
            <Flag country={country} />
          </span>
        ))}
        <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={2.6} />
      </span>
    </button>
  );
}

export const WinnersLine = memo(WinnersLineComponent);
export const PastWinners = memo(PastWinnersComponent);
