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
  attackCount,
  isImmersive,
  isDark,
  onToggleTheme,
  onSearchClick,
  onInstallClick,
  coinChange,
  onCoinClick,
}: {
  attackCount: number;
  /** True once the opening is over and the planet fills the screen. */
  isImmersive: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onSearchClick: () => void;
  onInstallClick: () => void;
  coinChange: number | null;
  onCoinClick: () => void;
}) {
  return (
    <header
      data-immersive={isImmersive}
      className="hud chrome chrome-top pointer-events-none fixed inset-x-0 top-0 z-20 px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-10 lg:px-6 lg:pt-6"
    >
      <div aria-hidden="true" className="hud-fade hud-leaves absolute inset-0 -z-10" />
      <div className="flex items-center gap-3">
        <div className="hud-leaves flex min-w-0 flex-1 items-center gap-3">
          <BrandLogo size={44} className="rounded-[12px]" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[24px] leading-[1.15] font-bold tracking-[-0.025em] text-ink lg:text-[28px]">
              {BRAND_NAME}
            </h1>
            <p className="truncate text-[13px] text-sub tabular-nums lg:text-[15px]">
              {formatCompactNumber(attackCount)}{" "}
              {attackCount === 1 ? "attack" : "attacks"}
              {" this hour"}
            </p>
          </div>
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
      {/* The coin takes the title's place once the opening is over. */}
      <div className="hud-rises mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onCoinClick}
          aria-label={
            coinChange === null
              ? COIN_TICKER
              : `${COIN_TICKER}, ${formatChange(coinChange)} today`
          }
          className="press surface pointer-events-auto flex h-12 items-center gap-2.5 rounded-full pr-4 pl-1.5 text-left"
        >
          <BrandLogo size={36} className="rounded-full ring-2 ring-[#ffb347]" />
          <span className="text-[15px] leading-tight font-bold tracking-[-0.01em] text-ink">
            {COIN_TICKER}
            <span className="block text-[13px] font-semibold tracking-normal tabular-nums">
              {coinChange === null ? (
                <span className="text-sub">See the coin</span>
              ) : (
                <span className={coinChange >= 0 ? "text-up" : "text-down"}>
                  {formatChange(coinChange)} today
                </span>
              )}
            </span>
          </span>
        </button>
        <div className="hud-leaves">
          <button
            type="button"
            onClick={onInstallClick}
            className="press surface install-only pointer-events-auto h-12 items-center rounded-full px-4 text-[15px] font-semibold text-accent-text"
          >
            Get the app
          </button>
        </div>
      </div>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
