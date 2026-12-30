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

  return (
    <div className="surface pointer-events-auto shrink-0 rounded-[26px] p-2 short:ml-14 short:rounded-full short:p-0 lg:bg-transparent! lg:p-0 lg:shadow-none!">
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("Open the ranking")}
        className="press block w-full rounded-[22px] text-left short:relative short:flex short:h-12 short:items-center short:rounded-full short:pr-4 short:pl-1"
      >
        <span className="flex h-9 items-center justify-between px-3 short:order-last short:h-auto short:shrink-0 short:px-0 lg:h-11">
          <span className="flex items-center text-[17px] font-bold tracking-[-0.02em] text-ink short:hidden lg:text-[20px]">
            {t("Leaderboard")}
            <ChevronRight className="h-5 w-5 text-sub" strokeWidth={2.4} />
          </span>
          <span className="text-[13px] text-sub tabular-nums">
            <span className="short:hidden">{t("Winner in")} </span>
            <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} />
          </span>
        </span>
        {entries.length === 0 ? (
          <span className="block px-3 pb-3 text-[15px] text-sub short:min-w-0 short:flex-1 short:truncate short:pb-0">
            {isLoading ? t("Loading the war") : (
              <>
                <span className="short:hidden">{t("A new war just started.")} </span>
                {t("Strike first.")}
              </>
            )}
          </span>
        ) : null}
        {/* One under the other, or side by side where the screen is low. */}
        <span className="block low:flex low:gap-1 short:contents">
          {entries.map(({ country, votes, rank }, index) => (
            <span
              key={country.code}
              className={cn(
                "relative flex h-8 items-center gap-2.5 overflow-hidden rounded-full px-3 text-[15px] leading-none text-ink low:min-w-0 low:flex-1 low:gap-1.5 low:px-2 short:min-w-0 short:gap-2.5 short:px-3 short:flex-1",
                index > 2 && "max-lg:hidden low:hidden",
                index > 0 && "short:hidden",
              )}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0.5 short:hidden left-0 w-full origin-left rounded-full bg-accent/12 transition-transform duration-500 ease-glide"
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
              <span className="relative min-w-0 flex-1 truncate py-1 font-semibold low:sr-only short:not-sr-only short:relative short:flex-1 short:truncate short:py-1">
                {country.name}
              </span>
              <span className="relative font-bold tabular-nums low:ml-auto">
                {formatCompactNumber(votes)}
              </span>
            </span>
          ))}
        </span>
      </button>
      <PastWinners
        winners={winners}
        onOpen={onOpenWinners}
        className="w-full px-3 short:hidden"
      />
    </div>
  );
}

export const TopCountries = memo(TopCountriesComponent);
