"use client";

import { memo } from "react";
import { Moon, Search, Sun } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { BRAND_NAME, COIN_TICKER } from "@/lib/brand";
import { formatChange } from "@/lib/coin";
import { formatCompactNumber } from "@/lib/utils";

const ICON_BUTTON =
  "press flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-fill";

function TopHudComponent({
  totalVotes,
  activeUsers,
  isDark,
  onToggleTheme,
  onSearchClick,
  onInstallClick,
  coinChange,
  onCoinClick,
}: {
  totalVotes: number;
  activeUsers: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onSearchClick: () => void;
  onInstallClick: () => void;
  coinChange: number | null;
  onCoinClick: () => void;
}) {
  return (
    <header className="hud-fade pointer-events-none fixed inset-x-0 top-0 z-20 px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-10 lg:px-6 lg:pt-6">
      <div className="flex items-center gap-3">
        <BrandLogo size={44} className="rounded-[12px]" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[24px] leading-[1.15] font-bold tracking-[-0.025em] text-ink lg:text-[28px]">
            {BRAND_NAME}
          </h1>
          <p className="truncate text-[13px] text-sub tabular-nums lg:text-[15px]">
            {formatCompactNumber(totalVotes)}{" "}
            {totalVotes === 1 ? "complaint" : "complaints"}
            {" this week"}
          </p>
        </div>
        <div className="surface pointer-events-auto flex shrink-0 rounded-full p-0.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light" : "Switch to dark"}
            className={ICON_BUTTON}
          >
            {isDark ? (
              <Sun className="h-5 w-5" strokeWidth={2} />
            ) : (
              <Moon className="h-5 w-5" strokeWidth={2} />
            )}
          </button>
          <button
            type="button"
            onClick={onSearchClick}
            aria-label="Search countries"
            className={ICON_BUTTON}
          >
            <Search className="h-5 w-5" strokeWidth={2.2} />
          </button>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <p className="surface flex h-8 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-ink tabular-nums">
          <span
            aria-hidden="true"
            className="live-dot h-2 w-2 rounded-full bg-live"
          />
          {formatCompactNumber(activeUsers)} online
        </p>
        <button
          type="button"
          onClick={onInstallClick}
          className="press surface install-only pointer-events-auto flex h-8 items-center rounded-full px-3 text-[13px] font-semibold text-accent-text"
        >
          Get the app
        </button>
        {coinChange === null ? null : (
          <button
            type="button"
            onClick={onCoinClick}
            aria-label={`${COIN_TICKER}, ${formatChange(coinChange)} today`}
            className="press surface pointer-events-auto flex h-8 items-center gap-1.5 rounded-full pr-3 pl-1.5 text-[13px] font-semibold tabular-nums"
          >
            <BrandLogo size={20} className="rounded-full" />
            <span className={coinChange >= 0 ? "text-up" : "text-down"}>
              {formatChange(coinChange)}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
