"use client";

import { memo } from "react";
import { ChevronRight } from "lucide-react";

import { Flag } from "@/components/Flag";
import { PastWinners } from "@/components/PastWinners";
import { CooldownText } from "@/components/CooldownText";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { LAST_CALL_MS, type RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";


/** The race as it stands, where there is room for it: beside the globe. */
function TopCountriesComponent({
  entries,
  winners,
  endsAt,
  onOpen,
  onOpenWinners,
}: {
  /** Best first, only countries with points. */
  entries: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  endsAt: string | null;
  onOpen: () => void;
  onOpenWinners: () => void;
}) {
  const topScore = entries[0]?.votes ?? 1;

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open the ranking"
        className="press block w-full rounded-[22px] text-left"
      >
        <span className="flex h-11 items-center justify-between px-3">
          <span className="flex items-center text-[20px] font-bold tracking-[-0.02em] text-ink">
            This hour
            <ChevronRight className="h-5 w-5 text-sub" strokeWidth={2.4} />
          </span>
          <span className="text-[13px] text-sub tabular-nums">
            Winner in <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} />
          </span>
        </span>
        {entries.length === 0 ? (
          <span className="block px-3 pb-3 text-[15px] text-sub">
            Nobody has attacked yet. Strike first.
          </span>
        ) : null}
        {entries.map(({ country, votes, rank }, index) => (
          <span
            key={country.code}
            className={cn(
              "relative flex h-9 items-center gap-2.5 overflow-hidden rounded-full px-3 text-[15px] leading-none text-ink",
              index > 0 && "[@media(max-height:680px)]:hidden",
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
            <span className="relative font-bold tabular-nums">
              {formatCompactNumber(votes)}
            </span>
          </span>
        ))}
      </button>
      <PastWinners
        winners={winners}
        onOpen={onOpenWinners}
        className="w-full px-3 [@media(max-height:680px)]:hidden"
      />
    </div>
  );
}

export const TopCountries = memo(TopCountriesComponent);
