"use client";

import { memo } from "react";
import { Moon, Pin, Search, Sun, Volume2, VolumeX } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { FitLine } from "@/components/FitLine";
import { OnlineCount } from "@/components/OnlineCount";
import { useIsSoundOn } from "@/hooks/useSound";
import { BRAND_NAME, COIN_TICKER } from "@/lib/brand";
import { formatChange } from "@/lib/coin";
import { toggleSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

const ICON_BUTTON =
  "press pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-panel text-ink";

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
    <header className="chrome pointer-events-none fixed inset-x-0 top-0 z-20 px-4 pt-[calc(var(--safe-top)+0.625rem)] pb-10 lg:pt-6 lg:pr-(--side-right) lg:pl-(--side-left)">
      <div aria-hidden="true" className="hud-fade absolute inset-x-0 top-0 -z-10 h-[calc(var(--safe-top)+6rem)] lg:hidden" />
      <div className="flex items-center gap-2.5">
        <BrandLogo size={42} className="rounded-[12px]" />
        <div className="min-w-0 flex-1">
          <h1 lang="en" className="board truncate text-[28px] leading-[0.95] text-ink max-[389px]:text-[24px] max-[350px]:text-[21px]">
            <FitLine>{BRAND_NAME}</FitLine>
          </h1>
          {/* One after the other on a phone, which has no room for both. */}
          <p
            className={cn(
              "text-[13px] leading-tight text-sub tabular-nums max-lg:grid lg:truncate",
              attacksToday > 0 && "hud-turns",
            )}
          >
            <span className="max-lg:col-start-1 max-lg:row-start-1 max-lg:truncate">
              <OnlineCount count={activeUsers} />
            </span>
            {attacksToday > 0 ? (
              <>
                <span className="max-lg:hidden flat:hidden">{" · "}</span>
                <span className="max-lg:col-start-1 max-lg:row-start-1 max-lg:truncate flat:hidden max-[389px]:text-[12px] max-[350px]:text-[11px] max-[389px]:[&:lang(vi)]:tracking-[-0.045em]">
                  {t("{n} attack|{n} attacks", { n: attacksToday })}
                  <span className="max-lg:hidden"> {t("in 24h")}</span>
                  <span className="lg:hidden"> · 24h</span>
                </span>
              </>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={onCoinClick}
          aria-label={
            coinChange === null
              ? COIN_TICKER
              : `${COIN_TICKER}, ${t("{change} today", { change: formatChange(coinChange) })}`
          }
          className="press pointer-events-auto flex h-11 items-center gap-2 rounded-[14px] bg-panel pe-3 ps-1.5 text-start"
        >
          <BrandLogo size={32} className="rounded-full ring-2 ring-[#ffb347]" />
          <span className="leading-none">
            <span lang="en" className="board block text-[15px] leading-none text-ink max-[350px]:hidden">
              {COIN_TICKER}
            </span>
            {coinChange === null ? (
              <span className="text-[13px] text-sub">{t("See the coin")}</span>
            ) : (
              <span
                className={cn(
                  "text-[13px] leading-none font-bold tabular-nums",
                  coinChange >= 0 ? "text-up" : "text-down",
                )}
              >
                {formatChange(coinChange)}
              </span>
            )}
          </span>
        </button>
      </div>
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={isDark ? t("Switch to light") : t("Switch to dark")}
        className={cn(ICON_BUTTON, "absolute mt-2 lg:hidden", isDark ? "text-sub" : "text-[#e08600]")}
      >
        {isDark ? (
          <Moon className="h-5 w-5" strokeWidth={2.2} />
        ) : (
          <Sun className="h-5 w-5 fill-current" strokeWidth={2.2} />
        )}
      </button>
      {/* Used now and then: down the side, clear of the globe. */}
      <div className="mt-2 flex flex-col items-end gap-2 tight:flex-row-reverse lg:absolute lg:top-6 lg:right-(--side-right) lg:mt-14">
        <button
          type="button"
          onClick={onSearchClick}
          aria-label={t("Search countries")}
          className={ICON_BUTTON}
        >
          <Search className="h-5 w-5" strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={isLoud ? t("Turn the sound off") : t("Turn the sound on")}
          aria-pressed={isLoud}
          className={cn(ICON_BUTTON, isLoud ? "text-ink" : "text-sub")}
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
            ICON_BUTTON,
            // On a low screen a third one down this side would lie on the chat.
            "lg:hidden squat:absolute squat:start-4 squat:mt-13 tight:start-17 tight:mt-0",
            isPinned ? "text-ink" : "text-sub",
          )}
        >
          <Pin
            className={cn("h-5 w-5", isPinned ? "fill-current" : "rotate-45")}
            strokeWidth={2.2}
          />
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? t("Switch to light") : t("Switch to dark")}
          className={cn(ICON_BUTTON, "text-sub max-lg:hidden flat:hidden")}
        >
          {isDark ? (
            <Sun className="h-5 w-5" strokeWidth={2.2} />
          ) : (
            <Moon className="h-5 w-5" strokeWidth={2.2} />
          )}
        </button>
      </div>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
