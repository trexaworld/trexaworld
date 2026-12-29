"use client";

import { memo } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";
import { BRAND_NAME, COIN_TICKER } from "@/lib/brand";
import { formatChange } from "@/lib/coin";
import { formatCompactNumber } from "@/lib/utils";

function TopHudComponent({
  attacksToday,
  activeUsers,
  nickname,
  home,
  onProfileClick,
  coinChange,
  onCoinClick,
}: {
  attacksToday: number;
  activeUsers: number;
  nickname: string | null;
  home: CountryDefinition | null;
  onProfileClick: () => void;
  coinChange: number | null;
  onCoinClick: () => void;
}) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-10 lg:px-6 lg:pt-6">
      <div aria-hidden="true" className="hud-fade absolute inset-0 -z-10 lg:hidden" />
      <div className="flex items-center gap-3">
        <BrandLogo size={44} className="rounded-[12px] max-[350px]:hidden" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[22px] leading-[1.15] lg:text-[24px] font-bold tracking-[-0.025em] text-ink max-[350px]:text-[19px]">
            {BRAND_NAME}
          </h1>
          <p className="truncate text-[15px] leading-tight text-sub tabular-nums">
            {activeUsers > 0 ? (
              <span className="text-up">
                {formatCompactNumber(activeUsers)} online
              </span>
            ) : null}
            {/* On phones the latest attack is on screen anyway. */}
            {attacksToday > 0 ? (
              <span className={activeUsers > 0 ? "hidden lg:inline" : undefined}>
                {activeUsers > 0 ? " · " : null}
                {formatCompactNumber(attacksToday)}{" "}
                {attacksToday === 1 ? "attack" : "attacks"} in 24h
              </span>
            ) : null}
            {activeUsers > 0 || attacksToday > 0 ? null : "Countries at war"}
          </p>
        </div>
        {/* Phones have the coin in the tab bar. */}
        <button
          type="button"
          onClick={onCoinClick}
          aria-label={
            coinChange === null
              ? COIN_TICKER
              : `${COIN_TICKER}, ${formatChange(coinChange)} today`
          }
          className="press surface pointer-events-auto hidden h-12 items-center gap-2.5 rounded-full pr-4 pl-1.5 text-left lg:flex"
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
        <button
          type="button"
          onClick={onProfileClick}
          aria-label={nickname ? `Your profile, ${nickname}` : "Pick a nickname"}
          className="press surface pointer-events-auto flex h-12 max-w-[42vw] shrink-0 items-center gap-2 rounded-full pr-4 pl-3 text-[15px] font-semibold text-ink lg:max-w-56"
        >
          <span className="shrink-0 text-[22px] leading-none">
            <Flag country={home} />
          </span>
          <span className="truncate">{nickname ?? "Nickname"}</span>
        </button>
      </div>
    </header>
  );
}

export const TopHud = memo(TopHudComponent);
