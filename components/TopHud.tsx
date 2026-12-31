"use client";

import { memo } from "react";
import { Moon, Pin, Search, Sun, Volume2, VolumeX } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { OnlineCount } from "@/components/OnlineCount";
import { useIsSoundOn } from "@/hooks/useSound";
import { BRAND_NAME, COIN_TICKER } from "@/lib/brand";
import { formatChange } from "@/lib/coin";
import { toggleSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

const ICON_BUTTON =
  "press flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-fill";

function TopHudComponent({
  attacksToday,
  activeUsers,
  isDark,
  onToggleTheme,
  onSearchClick,
  isPinned,
  onTogglePin,
  coinChange,
  onCoinClick,
}: {
  attacksToday: number;
  activeUsers: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onSearchClick: () => void;
  /** Pinned, the menu stays while the map moves. */
  isPinned: boolean;
  onTogglePin: () => void;
  coinChange: number | null;
  onCoinClick: () => void;
}) {
  const t = useT();
  const isLoud = useIsSoundOn();
  return (
    <header className="chrome pointer-events-none fixed inset-x-0 top-0 z-20 px-4 pt-[calc(var(--safe-top)+0.75rem)] pb-10 lg:px-6 lg:pt-6">
      <div aria-hidden="true" className="hud-fade absolute inset-0 -z-10 lg:hidden" />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <BrandLogo size={44} className="rounded-[12px]" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[24px] leading-[1.15] font-bold tracking-[-0.025em] text-ink max-[350px]:text-[20px]">
            {BRAND_NAME}
          </h1>
          <p className="truncate text-[15px] leading-tight text-sub tabular-nums">
            <OnlineCount count={activeUsers} />
            {attacksToday > 0 ? (
              <span className="max-[350px]:hidden">
                {" · "}
                {t("{n} attack|{n} attacks", { n: attacksToday })}
                <span className="max-lg:hidden"> {t("in 24h")}</span>
              </span>
            ) : null}
          </p>
        </div>
        {/* The coin has a line of its own on phones, beside the pin. */}
        <div className="order-last flex w-full items-center gap-2 lg:order-none lg:w-auto">
          <button
            type="button"
            onClick={onCoinClick}
            aria-label={
              coinChange === null
                ? COIN_TICKER
                : `${COIN_TICKER}, ${t("{change} today", { change: formatChange(coinChange) })}`
            }
            className="press surface pointer-events-auto flex h-12 items-center gap-2.5 rounded-full pr-4 pl-1.5 text-left"
          >
            <BrandLogo size={36} className="rounded-full ring-2 ring-[#ffb347]" />
            <span className="text-[15px] leading-tight font-bold tracking-[-0.01em] text-ink">
              {COIN_TICKER}
              <span className="block text-[13px] font-semibold tracking-normal tabular-nums">
                {coinChange === null ? (
                  <span className="text-sub">{t("See the coin")}</span>
                ) : (
                  <span className={coinChange >= 0 ? "text-up" : "text-down"}>
                    {t("{change} today", { change: formatChange(coinChange) })}
                  </span>
                )}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={isLoud ? t("Turn the sound off") : t("Turn the sound on")}
            aria-pressed={isLoud}
            className={cn(
              "press surface pointer-events-auto ml-auto flex h-12 w-12 items-center justify-center rounded-full",
              isLoud ? "text-accent-text" : "text-sub",
            )}
          >
            {isLoud ? (
              <Volume2 className="h-5 w-5" strokeWidth={2.2} />
            ) : (
              <VolumeX className="h-5 w-5" strokeWidth={2.2} />
            )}
          </button>
          <button
            type="button"
            onClick={onTogglePin}
            aria-label={isPinned ? t("Unpin the menu") : t("Pin the menu")}
            aria-pressed={isPinned}
            className={cn(
              "press surface pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full lg:hidden",
              isPinned ? "text-accent-text" : "text-sub",
            )}
          >
            <Pin
              className={cn("h-5 w-5", isPinned ? "fill-current" : "rotate-45")}
              strokeWidth={2.2}
            />
          </button>
        </div>
        <div className="surface pointer-events-auto flex shrink-0 rounded-full p-0.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? t("Switch to light") : t("Switch to dark")}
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
            aria-label={t("Search countries")}
            className={ICON_BUTTON}
          >
            <Search className="h-5 w-5" strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
