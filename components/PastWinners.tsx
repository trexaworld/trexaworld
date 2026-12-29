import { memo } from "react";
import { ChevronRight } from "lucide-react";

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

export const PastWinners = memo(PastWinnersComponent);
