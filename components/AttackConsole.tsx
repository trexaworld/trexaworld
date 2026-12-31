"use client";

import { memo, useEffect, useRef, useState } from "react";
import { ChevronDown, Crosshair, Pencil } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { CooldownText } from "@/components/CooldownText";
import { Flag } from "@/components/Flag";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { COIN_TICKER } from "@/lib/brand";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import type { Translate } from "@/lib/languages/translate";
import { cn } from "@/lib/utils";
import { ATTACK_POINTS } from "@/lib/war";

/** What pressing the button is good for, as the race stands. */
export function goalFor(
  t: Translate,
  home: CountryDefinition,
  points: number,
  top: readonly RankedCountryItem[],
): string {
  const rival = top.find(({ country }) => country.code !== home.code)?.votes ?? 0;
  if (points === 0) {
    return t("+{points} points for {country}", { points: ATTACK_POINTS, country: home.name });
  }
  if (points > rival) {
    return t("{country} is winning. Keep it there.", { country: home.name });
  }
  return t("{n} point to take the lead|{n} points to take the lead", {
    n: rival - points + 1,
  });
}

/** Fills up while the next attack loads. The browser moves it, not React. */
function Reload({ endsAt }: { endsAt: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  // Somebody who comes back halfway sees only the rest of the way.
  const [startsAt] = useState(() => Date.now());
  useEffect(() => {
    const left = Date.parse(endsAt) - Date.now();
    if (left <= 0) return;
    const whole = Math.max(left, Date.parse(endsAt) - startsAt, 60_000);
    const fill = ref.current?.animate(
      [
        { transform: `scaleX(${1 - left / whole})` },
        { transform: "scaleX(1)" },
      ],
      { duration: left, easing: "linear", fill: "forwards" },
    );
    return () => fill?.cancel();
  }, [endsAt, startsAt]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 origin-left bg-accent/35"
      style={{ transform: "scaleX(0)" }}
    />
  );
}

const SIDE =
  "press flex h-14 min-w-0 flex-1 items-center gap-2.5 rounded-[20px] bg-fill px-3 text-left short:h-12 max-[350px]:gap-1.5 max-[350px]:px-2";

/** Who fights whom, and the one button that matters. */
function AttackConsoleComponent({
  home,
  origin,
  target,
  nickname,
  homePoints,
  top,
  nextAttackAt,
  isLocating,
  isBusy,
  isHolder,
  isBoosted,
  onShowProfile,
  onPickCountry,
  onPickTarget,
  onAttack,
  onInvite,
  onCallBackup,
  onHolderClick,
}: {
  /** The country this visitor fights for. */
  home: CountryDefinition | null;
  /** Where they really are, when that is another country. */
  origin: CountryDefinition | null;
  target: CountryDefinition | null;
  nickname: string | null;
  homePoints: number;
  /** The best few with points; empty while a round is fresh. */
  top: readonly RankedCountryItem[];
  nextAttackAt: string | null;
  isLocating: boolean;
  isBusy: boolean;
  isHolder: boolean;
  /** Fast already, thanks to somebody they brought. */
  isBoosted: boolean;
  onShowProfile: () => void;
  onPickCountry: () => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  onInvite: () => void;
  onCallBackup: () => void;
  onHolderClick: () => void;
}) {
  const t = useT();
  return (
    <div className="surface pointer-events-auto shrink-0 rounded-[30px] p-2 lg:bg-transparent! lg:p-0 lg:shadow-none!">
      {home ? (
        <div className="relative mb-2 flex gap-2">
          <button
            type="button"
            onClick={onShowProfile}
            aria-label={
              nickname ? t("Your profile, {name}", { name: nickname }) : t("Pick a nickname")
            }
            className={SIDE}
          >
            <span className="text-[30px] leading-none"><Flag country={home} /></span>
            <span className="min-w-0 flex-1 pr-2.5">
              <span className="block truncate text-[16px] leading-tight font-bold tracking-[-0.01em] text-ink">
                {home.name}
              </span>
              <span className="flex items-center gap-1 text-[13px] leading-tight text-sub">
                <span className="truncate">
                  {nickname ?? t("Nickname")}
                  {origin ? <> · <Flag country={origin} /></> : null}
                </span>
                <Pencil className="h-3 w-3 shrink-0" strokeWidth={2.4} />
              </span>
            </span>
          </button>
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 z-10 flex h-8 w-8 -translate-1/2 items-center justify-center rounded-full bg-panel text-[11px] font-black tracking-tight text-accent-text"
          >
            VS
          </span>
          <button
            type="button"
            onClick={onPickTarget}
            aria-label={t("Attack another country")}
            className={cn(SIDE, "flex-row-reverse text-right")}
          >
            <span className="text-[30px] leading-none">
              {target ? <Flag country={target} /> : <Crosshair className="h-7 w-7 text-sub" />}
            </span>
            <span className="min-w-0 flex-1 pl-2.5">
              <span className="block truncate text-[16px] leading-tight font-bold tracking-[-0.01em] text-ink">
                {target?.name ?? t("Pick who to attack")}
              </span>
              <span className="flex items-center justify-end gap-0.5 text-[13px] leading-tight text-sub">
                <span className="truncate">{t("Target")}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
              </span>
            </span>
          </button>
        </div>
      ) : isLocating ? (
        // Their place is kept, so nothing jumps once the country is known.
        <div aria-hidden="true" className="mb-2 flex gap-2">
          <span className={cn(SIDE, "opacity-50")} />
          <span className={cn(SIDE, "opacity-50")} />
        </div>
      ) : null}
      {home && nextAttackAt ? (
        // The countdown stays where the button was, and pressing it does
        // nothing: whoever wants to attack must never land somewhere else.
        <div className="relative flex h-[60px] items-center gap-2 overflow-hidden rounded-[22px] bg-fill pr-2 pl-4 short:h-14">
          <Reload endsAt={nextAttackAt} />
          <span className="relative min-w-0 flex-1 truncate text-[13px] leading-tight text-sub tabular-nums">
            {t("Attack in")}{" "}
            <span className="block text-[24px] leading-none font-bold tracking-[-0.02em] text-ink">
              <CooldownText endsAt={nextAttackAt} />
            </span>
          </span>
          {isHolder ? null : (
            <button
              type="button"
              onClick={onHolderClick}
              aria-label={t("Hold ${usd} of {coin} and attack every {seconds} seconds", { usd: HOLDER_MIN_USD, coin: COIN_TICKER, seconds: HOLDER_COOLDOWN_SECONDS })}
              className="press relative flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-panel pr-3 pl-1 text-[15px] font-semibold text-ink tabular-nums max-[350px]:pr-1"
            >
              <BrandLogo size={36} className="rounded-full" />
              <span className="max-[350px]:hidden">{HOLDER_COOLDOWN_SECONDS}s</span>
            </button>
          )}
          {isBoosted || isHolder ? (
            <button
              type="button"
              onClick={onCallBackup}
              aria-label={t("Call for backup on X")}
              className="press relative flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-[15px] font-semibold text-panel"
            >
              <XLogo className="h-4 w-4" />
              {t("Backup")}
            </button>
          ) : (
            <button
              type="button"
              onClick={onInvite}
              aria-label={t("Attack twice as fast")}
              className="press relative flex h-11 shrink-0 items-center rounded-full bg-ink px-4 text-[15px] font-semibold text-panel max-[350px]:px-3 max-[350px]:text-[13px]"
            >
              {t("Go faster")}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isBusy || isLocating}
          onClick={
            home ? (target ? () => onAttack(target) : onPickTarget) : onPickCountry
          }
          className="press attack-button ready-in h-[60px] w-full truncate rounded-[22px] px-5 text-white short:h-14"
        >
          {home && target ? (
            <>
              <span className="block truncate text-[21px] leading-tight font-extrabold tracking-[-0.02em]">
                {isBusy ? t("Attacking") : t("Attack")}
              </span>
              <span className="block truncate text-[13px] leading-tight font-medium">
                {goalFor(t, home, homePoints, top)}
              </span>
            </>
          ) : (
            <span className="text-[19px] font-bold">
              {home
                ? t("Pick who to attack")
                : isLocating
                  ? t("Finding your country")
                  : t("Pick your country")}
            </span>
          )}
        </button>
      )}
    </div>
  );
}

export const AttackConsole = memo(AttackConsoleComponent);
