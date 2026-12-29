import { memo } from "react";
import { ChevronRight } from "lucide-react";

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
      aria-label={`Past winners: ${past.map(({ country }) => country.name).join(", ")}`}
      className={cn(
        "press flex h-11 items-center gap-2 text-[13px] leading-none text-sub",
        className,
      )}
    >
      <span className="flex flex-1 items-center font-semibold whitespace-nowrap text-ink">
        {past.length === 1 ? "Last winner" : "Past winners"}
        <ChevronRight className="h-3.5 w-3.5 text-sub" strokeWidth={2.6} />
      </span>
      {past.map(({ startsAt, country }) => (
        <span key={startsAt} className="text-[20px]">
          <Flag country={country} />
        </span>
      ))}
    </button>
  );
}

export const PastWinners = memo(PastWinnersComponent);
