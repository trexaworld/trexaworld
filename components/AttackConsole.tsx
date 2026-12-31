"use client";

import { memo, useEffect, useRef, useState, type ReactNode } from "react";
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
      className="absolute inset-0 origin-left bg-accent/45"
      style={{ transform: "scaleX(0)" }}
    />
  );
}

/** One half of the card: a flag as large as it goes, and whose it is. */
function Side({
  country,
  name,
  note,
  isRight = false,
  label,
  onClick,
}: {
  country: CountryDefinition | null;
  name: string;
  note: ReactNode;
  isRight?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn("duel-side cursor-pointer", isRight ? "text-right" : "text-left")}
    >
      {country ? (
        <span key={country.code} aria-hidden="true" className="duel-flag">
          <Flag country={country} isLarge />
        </span>
      ) : (
        <Crosshair
          aria-hidden="true"
          className="absolute top-3 right-4 h-9 w-9 text-accent-text short:hidden"
          strokeWidth={2.4}
        />
      )}
      <span aria-hidden="true" className="duel-shade" />
      <span
        className={cn(
          "absolute inset-x-0 bottom-0 pb-2.5 short:pb-1.5",
          isRight ? "pr-3.5 pl-3" : "pr-7 pl-3.5",
        )}
      >
        <span className="board line-clamp-2 text-[27px] leading-[0.88] break-words short:text-[20px]">
          {name}
        </span>
        <span
          className={cn(
            "mt-1 flex items-center gap-1 text-[13px] leading-tight font-semibold text-white/80",
            isRight && "justify-end",
          )}
        >
          {note}
        </span>
      </span>
    </button>
  );
}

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
    <div className="pointer-events-auto shrink-0">
      {home ? (
        <div className="duel mb-2" data-hit={isBusy}>
          <Side
            country={home}
            name={home.name}
            label={nickname ? t("Your profile, {name}", { name: nickname }) : t("Pick a nickname")}
            onClick={onShowProfile}
            note={
              <>
                <span className="truncate">
                  {nickname ?? t("Nickname")}
                  {origin ? <> · <Flag country={origin} /></> : null}
                </span>
                <Pencil className="h-3 w-3 shrink-0" strokeWidth={2.6} />
              </>
            }
          />
          <Side
            isRight
            country={target}
            name={target?.name ?? t("Target")}
            label={t("Attack another country")}
            onClick={onPickTarget}
            note={
              <>
                <span className="truncate">{target ? t("Target") : t("Pick who to attack")}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
              </>
            }
          />
        </div>
      ) : isLocating ? (
        // Their place is kept, so nothing jumps once the country is known.
        <div aria-hidden="true" className="duel mb-2">
          <span className="duel-side" />
          <span className="duel-side" />
        </div>
      ) : null}
      {home && nextAttackAt ? (
        // The countdown stays where the button was, and pressing it does
        // nothing: whoever wants to attack must never land somewhere else.
        <div className="relative mb-[5px] flex h-16 items-center gap-2 overflow-hidden rounded-[18px] bg-cell pr-2 pl-4 short:h-14">
          <Reload endsAt={nextAttackAt} />
          <span className="relative min-w-0 flex-1 truncate text-[13px] leading-tight text-sub tabular-nums">
            {t("Attack in")}{" "}
            <span className="board block text-[34px] leading-[0.95] text-ink">
              <CooldownText endsAt={nextAttackAt} />
            </span>
          </span>
          {isHolder ? null : (
            <button
              type="button"
              onClick={onHolderClick}
              aria-label={t("Hold ${usd} of {coin} and attack every {seconds} seconds", { usd: HOLDER_MIN_USD, coin: COIN_TICKER, seconds: HOLDER_COOLDOWN_SECONDS })}
              className="press relative flex h-12 shrink-0 items-center gap-1.5 rounded-[14px] bg-panel pr-3 pl-1 text-[15px] font-semibold text-ink tabular-nums max-[350px]:pr-1"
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
              className="press relative flex h-12 shrink-0 items-center gap-2 rounded-[14px] bg-ink px-4 text-[15px] font-semibold text-panel"
            >
              <XLogo className="h-4 w-4" />
              {t("Backup")}
            </button>
          ) : (
            <button
              type="button"
              onClick={onInvite}
              aria-label={t("Attack twice as fast")}
              className="press relative flex h-12 shrink-0 items-center rounded-[14px] bg-ink px-4 text-[15px] font-semibold text-panel max-[350px]:px-3 max-[350px]:text-[13px]"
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
          className="press attack-button ready-in block h-16 w-full truncate px-5 text-white short:h-14"
        >
          {home && target ? (
            <>
              <span className="board block truncate pt-0.5 text-[34px] leading-[0.9] short:text-[29px]">
                {isBusy ? t("Attacking") : t("Attack")}
              </span>
              <span className="block truncate text-[13px] leading-tight font-semibold">
                {goalFor(t, home, homePoints, top)}
              </span>
            </>
          ) : (
            <span className="board text-[27px] leading-none">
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
