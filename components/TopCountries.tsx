"use client";

import { memo } from "react";
import { ChevronRight } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { PastWinners } from "@/components/PastWinners";
import { CooldownText } from "@/components/CooldownText";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { LAST_CALL_MS, type RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";

/** The race as it stands, and who won the last ones. */
function TopCountriesComponent({
  entries,
  winners,
  endsAt,
  isLoading,
  onOpen,
  onOpenWinners,
}: {
  /** Best first, only countries with points. */
  entries: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  endsAt: string | null;
  isLoading: boolean;
  onOpen: () => void;
  onOpenWinners: () => void;
}) {
  const t = useT();
  const topScore = entries[0]?.votes ?? 1;

  const timer = <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} />;

  return (
    <div className="surface pointer-events-auto shrink-0 rounded-full short:ml-14 lg:rounded-[26px] lg:bg-transparent! lg:shadow-none!">
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("Open the ranking")}
        className="press flex h-12 w-full items-center rounded-full pr-4 pl-1.5 text-left lg:block lg:h-auto lg:rounded-[22px] lg:px-0"
      >
        <span className="hidden h-11 items-center justify-between px-3 lg:flex">
          <span className="flex items-center text-[20px] font-bold tracking-[-0.02em] text-ink">
            {t("Leaderboard")}
            <ChevronRight className="h-5 w-5 text-sub" strokeWidth={2.4} />
          </span>
          <span className="text-[13px] text-sub tabular-nums">
            {t("Winner in")} {timer}
          </span>
        </span>
        {entries.length === 0 ? (
          <span className="block min-w-0 flex-1 truncate px-3 text-[15px] text-sub lg:pb-3">
            {isLoading
              ? t("Loading the war")
              : `${t("A new war just started.")} ${t("Strike first.")}`}
          </span>
        ) : null}
        {/* Side by side on a phone, one under the other in the panel. */}
        <span className={cn("min-w-0 flex-1 gap-1 lg:block", entries.length > 0 ? "flex" : "hidden")}>
          {entries.map(({ country, votes, rank }, index) => (
            <span
              key={country.code}
              className={cn(
                "relative flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-full px-1.5 text-[15px] leading-none text-ink lg:h-8 lg:justify-start lg:gap-2.5 lg:px-3",
                index === 0 && "max-lg:bg-accent/15",
                index > 1 && "max-[350px]:hidden",
                index > 2 && "max-lg:hidden",
              )}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0.5 left-0 hidden w-full origin-left rounded-full bg-accent/12 transition-transform duration-500 ease-glide lg:block"
                style={{ transform: `translate3d(${(votes / topScore - 1) * 100}%, 0, 0)` }}
              />
              <span
                className={cn(
                  "relative text-center font-bold tabular-nums max-[350px]:hidden lg:w-3",
                  rank === 1 ? "text-accent-text" : "text-sub",
                )}
              >
                {rank}
              </span>
              <span className="relative text-[20px]"><Flag country={country} /></span>
              <span className="relative sr-only min-w-0 flex-1 truncate py-1 font-semibold lg:not-sr-only lg:relative lg:flex-1 lg:truncate lg:py-1">
                {country.name}
              </span>
              <span className="relative font-bold tabular-nums">
                {formatCompactNumber(votes)}
              </span>
            </span>
          ))}
        </span>
        <span className="ml-2 shrink-0 text-[15px] font-semibold text-sub tabular-nums lg:hidden">
          <span className="sr-only">{t("Winner in")} </span>
          {timer}
        </span>
      </button>
      <PastWinners
        winners={winners}
        onOpen={onOpenWinners}
        className="w-full px-3 max-lg:hidden"
      />
    </div>
  );
}

export const TopCountries = memo(TopCountriesComponent);
