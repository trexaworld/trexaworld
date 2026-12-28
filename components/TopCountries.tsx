"use client";

import { memo } from "react";
import { ChevronRight } from "lucide-react";

import { CooldownText } from "@/components/CooldownText";
import { getCountryByCode } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { LAST_CALL_MS, type RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";

const WINNERS_SHOWN = 5;

/** The podium as it stands, and how long is left to change it. */
function TopCountriesComponent({
  entries,
  winners,
  endsAt,
  onOpen,
}: {
  /** Best first, only countries with points. */
  entries: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  endsAt: string | null;
  onOpen: () => void;
}) {
  const past = winners
    .slice(0, WINNERS_SHOWN)
    .flatMap(({ startsAt, countryCode }) => {
      const country = getCountryByCode(countryCode);
      return country ? [{ startsAt, country }] : [];
    });
  const topScore = entries[0]?.votes ?? 1;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open the ranking"
      className="press surface rise-in pointer-events-auto w-full max-w-[24rem] rounded-[26px] p-2 text-left"
    >
      <span className="flex items-center justify-between px-2.5 pt-0.5 pb-1.5 text-[13px] leading-none">
        <span className="flex items-center font-semibold text-ink">
          Leaderboard
          <ChevronRight className="h-3.5 w-3.5 text-sub" strokeWidth={2.6} />
        </span>
        <span className="text-sub tabular-nums">
          Winner in <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} />
        </span>
      </span>
      {entries.map(({ country, votes, rank }, index) => (
        <span
          key={country.code}
          className={cn(
            "relative flex h-[30px] items-center gap-2.5 overflow-hidden rounded-full px-2.5 text-[15px] leading-none text-ink",
            index === 2 && "[@media(max-height:700px)]:hidden",
          )}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0.5 left-0 w-full origin-left rounded-full bg-accent/12 transition-transform duration-500 ease-glide"
            style={{ transform: `translate3d(${(votes / topScore - 1) * 100}%, 0, 0)` }}
          />
          <span
            className={cn(
              "relative w-3 text-center font-bold tabular-nums",
              rank === 1 ? "text-accent-text" : "text-sub",
            )}
          >
            {rank}
          </span>
          <span className="relative text-[20px]">{country.flag}</span>
          <span className="relative min-w-0 flex-1 truncate py-1 font-semibold">
            {country.name}
          </span>
          <span className="relative tabular-nums">
            <span className="font-bold">{formatCompactNumber(votes)}</span>{" "}
            <span className="text-[13px] text-sub">
              {votes === 1 ? "point" : "points"}
            </span>
          </span>
        </span>
      ))}
      {past.length > 0 ? (
        <span className="mt-1 flex h-[30px] items-center gap-2 border-t border-line px-2.5 pt-1 text-[13px] leading-none text-sub">
          <span className="flex-1">
            {past.length === 1 ? "Last winner" : `Last ${past.length} winners`}
          </span>
          {past.map(({ startsAt, country }) => (
            <span key={startsAt} className="text-[20px]">
              {country.flag}
            </span>
          ))}
          {past.length === 1 ? (
            <span className="text-[15px] font-semibold text-ink">
              {past[0]?.country.name}
            </span>
          ) : null}
        </span>
      ) : null}
    </button>
  );
}

export const TopCountries = memo(TopCountriesComponent);
