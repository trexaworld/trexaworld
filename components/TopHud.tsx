"use client";

import { memo } from "react";
import { Moon, Pin, Search, Sun } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { BRAND_NAME, COIN_TICKER } from "@/lib/brand";
import { formatChange } from "@/lib/coin";
import { cn, formatCompactNumber } from "@/lib/utils";

const ICON_BUTTON =
  "press flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-fill";

function TopHudComponent({
  attackCount,
  activeUsers,
  isImmersive,
  isDark,
  onToggleTheme,
  onSearchClick,
  isPinned,
  onTogglePin,
  coinChange,
  onCoinClick,
}: {
  attackCount: number;
  activeUsers: number;
  /** True once the opening is over and the planet fills the screen. */
  isImmersive: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onSearchClick: () => void;
  /** Pinned, the controls stay on screen. */
  isPinned: boolean;
  onTogglePin: () => void;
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
            <p className="truncate text-[15px] text-sub tabular-nums">
              <span
                aria-hidden="true"
                className="live-dot mr-1.5 inline-block h-2 w-2 rounded-full bg-live align-[0.1em]"
              />
              <span className="font-semibold text-ink">
                {formatCompactNumber(activeUsers)} online
              </span>
              {", "}
              {formatCompactNumber(attackCount)}{" "}
              {attackCount === 1 ? "attack" : "attacks"}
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
      <div className="mt-3 flex items-center justify-between gap-2 lg:justify-start">
        <div className="hud-rises">
          <button
            type="button"
            onClick={onCoinClick}
            aria-label={
              coinChange === null
                ? COIN_TICKER
                : `${COIN_TICKER}, ${formatChange(coinChange)} today`
            }
            className="press surface pointer-events-auto flex h-12 items-center gap-2 rounded-full pr-3.5 pl-1.5 text-left lg:gap-2.5 lg:pr-4"
          >
            <BrandLogo size={36} className="rounded-full ring-2 ring-[#ffb347]" />
            <span className="text-[14px] leading-tight font-bold tracking-[-0.01em] text-ink lg:text-[15px]">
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
        </div>
        {/* What the colours on the globe mean, also before the first attack. */}
        <ul className="surface space-y-1.5 rounded-[18px] px-3.5 py-2.5 text-[13px] leading-none font-medium text-ink">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent" />
            Attackers
          </li>
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[#7d7674] dark:bg-black dark:ring-1 dark:ring-white/40"
            />
            Victims
          </li>
        </ul>
      </div>
      {/* Ink on white, reversed when pinned: clear among the reds. */}
      <button
        type="button"
        onClick={onTogglePin}
        aria-label="Keep everything on screen"
        aria-pressed={isPinned}
        className={cn(
          "surface pointer-events-auto absolute top-[calc(env(safe-area-inset-top)+8.5rem)] right-5 flex h-[54px] w-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full transition-transform duration-200 ease-glide active:scale-90 lg:top-24 lg:right-6",
          isPinned ? "text-panel" : "text-ink",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-0 rounded-full bg-ink transition-[transform,opacity] duration-300 ease-glide",
            isPinned ? "scale-100 opacity-100" : "scale-50 opacity-0",
          )}
        />
        <Pin
          className={cn(
            "relative h-5 w-5 transition-transform duration-300 ease-glide",
            isPinned ? "" : "rotate-45",
          )}
          strokeWidth={2.2}
          fill="currentColor"
        />
        <span className="relative text-[11px] leading-none font-semibold">
          {isPinned ? "Pinned" : "Pin"}
        </span>
      </button>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
