"use client";

import { memo } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import { Flag } from "@/components/Flag";
import { CooldownText } from "@/components/CooldownText";
import { getCountryByCode } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { LAST_CALL_MS, type RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";

const WINNERS_SHOWN = 5;
const ROUND =
  "flex h-[30px] w-[30px] items-center justify-center rounded-full transition-[background-color,color,transform] duration-200 ease-glide group-hover:brightness-95 group-active:scale-90";

/** The podium as it stands, and how long is left to change it. */
function TopCountriesComponent({
  entries,
  winners,
  endsAt,
  onOpen,
  onOpenWinners,
  onCollapse,
}: {
  /** Best first, only countries with points. */
  entries: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  endsAt: string | null;
  onOpen: () => void;
  onOpenWinners: () => void;
  onCollapse: (() => void) | null;
}) {
  const past = winners
    .slice(0, WINNERS_SHOWN)
    .flatMap(({ startsAt, countryCode }) => {
      const country = getCountryByCode(countryCode);
      return country ? [{ startsAt, country }] : [];
    });
  const topScore = entries[0]?.votes ?? 1;

  return (
    <div className="rise-in pointer-events-auto relative w-full max-w-[24rem]">
    <div className="surface rounded-[26px] p-2">
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open the ranking"
      className="press block w-full text-left"
    >
      <span className="flex items-center justify-between h-7 px-2.5 pb-1 text-[13px] leading-none">
        <span className="flex items-center font-semibold text-ink">
          Leaderboard
          <ChevronRight className="h-3.5 w-3.5 text-sub" strokeWidth={2.6} />
        </span>
        <span className={cn("text-sub tabular-nums", onCollapse && "mr-8")}>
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
          <span className="relative text-[20px]"><Flag country={country} /></span>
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
    </button>
      {past.length > 0 ? (
        <button
          type="button"
          onClick={onOpenWinners}
          aria-label="See who won the past hours"
          className="press mt-1 flex h-9 w-full items-center gap-2 border-t border-line px-2.5 pt-1 text-[13px] leading-none text-sub"
        >
          <span className="flex flex-1 items-center font-semibold text-ink">
            {past.length === 1 ? "Last winner" : "Past winners"}
            <ChevronRight className="h-3.5 w-3.5 text-sub" strokeWidth={2.6} />
          </span>
          {past.map(({ startsAt, country }) => (
            <span key={startsAt} className="text-[20px]">
              <Flag country={country} />
            </span>
          ))}
          {past.length === 1 ? (
            <span className="text-[15px] font-semibold text-ink">
              {past[0]?.country.name}
            </span>
          ) : null}
        </button>
      ) : null}
    </div>
      {/* Small to look at, 44 points to touch. */}
      <span className="absolute -top-1 right-0 flex">
        {onCollapse ? (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Fold the leaderboard"
            className="group flex h-11 w-10 cursor-pointer items-center justify-center"
          >
            <span className={cn(ROUND, "bg-fill text-sub")}>
              <ChevronDown className="h-4 w-4" strokeWidth={2.6} />
            </span>
          </button>
        ) : null}
      </span>
    </div>
  );
}

export const TopCountries = memo(TopCountriesComponent);
