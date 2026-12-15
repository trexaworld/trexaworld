"use client";

import { memo, useMemo } from "react";
import { CalendarClock, Moon, Search, Sun, Users } from "lucide-react";

import { BrandLogo, BrandWordmark } from "@/components/BrandLogo";
import { CooldownText } from "@/components/CooldownText";
import { getSeasonWindow } from "@/lib/season";
import { cn, formatCompactNumber } from "@/lib/utils";

export interface TopHudProps {
  totalVotes: number;
  votedCountriesCount: number;
  activeUsers: number;
  canVote: boolean;
  nextVoteAt: string | null;
  isDark?: boolean;
  onToggleTheme?: () => void;
  onSearchClick?: () => void;
  className?: string;
}

function TopHudComponent({
  totalVotes,
  votedCountriesCount,
  activeUsers,
  canVote,
  nextVoteAt,
  isDark = false,
  onToggleTheme,
  onSearchClick,
  className,
}: TopHudProps) {
  const season = useMemo(() => getSeasonWindow(), []);

  return (
    <header
      className={cn(
        "pointer-events-none fixed top-[calc(env(safe-area-inset-top)+0.6rem)] right-[calc(env(safe-area-inset-right)+0.625rem)] left-[calc(env(safe-area-inset-left)+0.625rem)] z-30 flex justify-center sm:top-[calc(env(safe-area-inset-top)+0.85rem)] sm:right-5 sm:left-5",
        className,
      )}
    >
      <div className="pointer-events-auto flex w-full max-w-4xl flex-nowrap items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/[0.96] px-2 py-1 shadow-[0_12px_36px_rgba(0,0,0,0.08)] sm:gap-3 sm:px-3 sm:py-1.5 dark:border-white/[0.1] dark:bg-[#0D121B]/[0.96] dark:shadow-[0_16px_44px_rgba(0,0,0,0.55)]">
        <div className="flex min-w-0 items-center gap-1.5 pl-1 sm:gap-2">
          <BrandLogo size={18} />
          <div className="min-w-0">
            <p className="truncate text-[13px] sm:text-[14px]">
              <BrandWordmark />
            </p>
            <p className="truncate text-[10px] font-medium text-[#86868B] tabular-nums sm:hidden dark:text-[#98989F]">
              {formatCompactNumber(totalVotes)}{" "}
              {totalVotes === 1 ? "person" : "people"}
            </p>
          </div>
        </div>

        <div className="mx-auto hidden items-center gap-2 text-[12px] whitespace-nowrap tabular-nums sm:flex">
          <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {formatCompactNumber(totalVotes)}
          </span>
          <span className="text-[#86868B] dark:text-[#98989F]">
            {totalVotes === 1 ? "person" : "people"}
          </span>
          <span className="text-black/15 dark:text-white/15">·</span>
          <span className="text-[#86868B] dark:text-[#98989F]">
            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {votedCountriesCount}
            </span>{" "}
            ranked
          </span>
          <span className="hidden text-black/15 lg:inline dark:text-white/15">
            ·
          </span>
          <span
            title={`Weekly window: ${season.rangeLabel}`}
            className="hidden items-center gap-1 text-[11px] font-medium text-[#86868B] lg:inline-flex dark:text-[#98989F]"
          >
            <CalendarClock className="h-3 w-3 opacity-80" strokeWidth={2} />
            {season.championDecided
              ? "2026 Locked"
              : `${season.daysUntilChampion}d to Dec 30`}
          </span>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <span
            title="Live visitors on the map"
            className="hidden items-center gap-1.5 rounded-full border border-black/[0.06] bg-black/[0.03] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-[#86868B] tabular-nums md:inline-flex dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#98989F]"
          >
            <Users className="h-3 w-3 text-[#34C759] dark:text-[#30D158]" strokeWidth={2} />
            {formatCompactNumber(activeUsers)}
          </span>

          {canVote ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#34C759]/25 bg-[#34C759]/12 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-[#248A3D] dark:border-[#30D158]/25 dark:text-[#30D158]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34C759] dark:bg-[#30D158]" />
              Ready
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-full border border-[#FF9F0A]/25 bg-[#FF9F0A]/14 px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-[#C93400] tabular-nums sm:px-2.5 dark:border-[#FFD60A]/25 dark:text-[#FFD60A]">
              <CooldownText endsAt={nextVoteAt} />
            </span>
          )}

          {onSearchClick ? (
            <button
              type="button"
              onClick={onSearchClick}
              aria-label="Search countries"
              className="inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-black/[0.06] bg-black/[0.03] px-2.5 text-[#1D1D1F] transition-colors hover:bg-black/[0.07] active:scale-[0.97] sm:px-3 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.1]"
            >
              <Search className="h-4 w-4" strokeWidth={2} />
              <kbd className="hidden font-sans text-[11px] font-medium text-[#86868B] lg:inline dark:text-[#98989F]">
                ⌘K
              </kbd>
            </button>
          ) : null}

          {onToggleTheme ? (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? "Switch to light" : "Switch to dark"}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/[0.06] bg-black/[0.03] text-[#1D1D1F] transition-colors hover:bg-black/[0.07] active:scale-[0.96] dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.1]"
            >
              {isDark ? (
                <Sun className="h-4 w-4" strokeWidth={2} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={2} />
              )}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
export default TopHud;
