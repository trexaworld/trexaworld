"use client";

import { memo, useState } from "react";
import { Loader2 } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { FlagLabel } from "@/components/FlagLabel";
import { CooldownText } from "@/components/CooldownText";
import { Sheet, SheetBody, titleSize } from "@/components/Sheet";
import { TopAttackers } from "@/components/TopAttackers";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import { getWeekNumber, hoursWon } from "@/lib/rounds";
import { formatCompactNumber } from "@/lib/utils";
import { ATTACK_POINTS } from "@/lib/war";

const PRIMARY =
  "press flex min-h-[52px] w-full items-center justify-center gap-2.5 attack-button rounded-[18px] px-5 board text-[25px] leading-none text-white";
const SECONDARY =
  "press flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[18px] bg-fill px-5 text-[17px] font-semibold text-ink hover:bg-fill-strong";

/** One country in the war: your own, or one to attack. */
function CountryDrawerComponent({
  country: selected,
  home,
  originCode,
  target,
  score,
  rank,
  attacks,
  hits,
  wins,
  roundEndsAt,
  standing,
  nextAttackAt,
  isBusy,
  onClose,
  onJoin,
  onAttack,
  onAim,
  onPickTarget,
  onCallBackup,
  canSpeedUp,
  onSpeedUp,
}: {
  country: CountryDefinition | null;
  home: CountryDefinition | null;
  /** Where they are connected from, when that is another country. */
  originCode: string | null;
  /** The strongest enemy of the visitor's own country. */
  target: CountryDefinition | null;
  score: number;
  rank: number;
  /** Made and taken this hour. */
  attacks: number;
  hits: number;
  /** Hours won this week. */
  wins: number;
  roundEndsAt: string | null;
  /** One line about the race, e.g. "3 points behind Germany". */
  standing: string;
  nextAttackAt: string | null;
  isBusy: boolean;
  onClose: () => void;
  onJoin: (country: CountryDefinition) => void;
  onAttack: (target: CountryDefinition) => void;
  /** During the wait: back to the big button, with this country as its target. */
  onAim: (target: CountryDefinition) => void;
  onPickTarget: () => void;
  onCallBackup: () => void;
  canSpeedUp: boolean;
  onSpeedUp: () => void;
}) {
  const t = useT();
  const current = { country: selected, score, rank, attacks, hits, wins, standing };
  // Keep showing the last country while the sheet slides away.
  const [shown, setShown] = useState(current);
  if (
    selected &&
    (shown.country !== selected ||
      shown.score !== score ||
      shown.rank !== rank ||
      shown.attacks !== attacks ||
      shown.hits !== hits ||
      shown.wins !== wins ||
      shown.standing !== standing)
  ) {
    setShown(current);
  }
  const { country } = shown;
  // Until the scores are here, nobody is "unranked" or without points.
  const isKnown = roundEndsAt !== null;
  if (!country) return null;

  const isHome = home?.code === country.code;
  // Nobody attacks their own country, not even from another side.
  const isOrigin = originCode === country.code;
  const isOwn = isHome || isOrigin;
  const enemy = isOwn ? target : country;
  const canAim = !isOwn;

  return (
    <Sheet
      open={selected !== null}
      onClose={onClose}
      label={country.name}
      isClear
      banner={country}
      header={
        <div className="flex items-end gap-3.5">
          <div className="@container min-w-0 flex-1">
            <h2
              className="board line-clamp-3 leading-[0.9] break-words [--title:42px]"
              style={{ fontSize: titleSize(country.name) }}
            >
              {country.name}
            </h2>
            <p className="truncate text-[15px] font-semibold text-white/80 tabular-nums">
              {isKnown ? shown.standing : t("Loading the war")}
            </p>
          </div>
          <div className="shrink-0 text-end leading-none tabular-nums">
            <p className="board text-[52px] leading-[0.85]">
              {isKnown ? formatCompactNumber(shown.score) : "–"}
            </p>
            <p className="mt-1.5 text-[13px] font-semibold text-white/80">
              {!isKnown
                ? null
                : shown.rank > 0
                  ? t("Rank #{rank}", { rank: String(shown.rank) })
                  : t("Unranked")}
            </p>
          </div>
        </div>
      }
    >
      <SheetBody className="flex flex-col gap-2.5 pt-2 pb-5">
        <dl className="mb-1 divide-y divide-line rounded-[18px] bg-cell px-4 text-[15px] leading-snug tabular-nums">
          {[
            {
              label: t("This hour"),
              value: isKnown
                ? t("{n} attack, hit {hits}×|{n} attacks, hit {hits}×", {
                    n: shown.attacks,
                    hits: shown.hits,
                  })
                : "–",
            },
            ...(shown.wins > 0 && roundEndsAt
              ? [
                  {
                    label: t("Week {n}", { n: getWeekNumber(Date.parse(roundEndsAt) - 1) }),
                    value: hoursWon(t, shown.wins),
                  },
                ]
              : []),
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-sub">{label}</dt>
              <dd className="line-clamp-2 min-w-0 text-end font-semibold [overflow-wrap:anywhere] text-ink">
                {value}
              </dd>
            </div>
          ))}
          {selected && shown.attacks > 0 ? (
            <TopAttackers key={country.code} countryCode={country.code} />
          ) : null}
        </dl>
        {isOwn ? (
          <p className="px-4 pb-1 text-center text-[15px] text-pretty text-ink">
            {isHome
              ? t("This is your country, so you can't attack it.")
              : t("You are in {country}, so you can't attack it.", {
                  country: country.name,
                })}
          </p>
        ) : null}
        {!home ? (
          <>
            <button type="button" onClick={() => onJoin(country)} className={PRIMARY}>
              {t("Fight for {country}", { country: country.name })}
            </button>
            <p className="px-4 text-center text-[13px] text-sub">
              {t("Attack other countries. The highest score wins every hour.")}
            </p>
          </>
        ) : nextAttackAt ? (
          <>
            <p className="pt-2 text-center text-[15px] text-sub">
              {t("Reloading. Attack again in")}
            </p>
            <p className="pb-4 text-center board text-[64px] leading-none text-ink">
              <CooldownText endsAt={nextAttackAt} />
            </p>
            {canAim ? (
              <button type="button" onClick={() => onAim(country)} className={PRIMARY}>
                <FlagLabel country={country} isAim />
              </button>
            ) : null}
            {canSpeedUp ? (
              <button type="button" onClick={onSpeedUp} className={canAim ? SECONDARY : PRIMARY}>
                {t("Speed up")}
              </button>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onCallBackup}
                aria-label={t("Call for backup on X")}
                className={SECONDARY}
              >
                <XLogo className="h-[18px] w-[18px] shrink-0" />
                {t("Call for backup")}
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => (enemy ? onAttack(enemy) : onPickTarget())}
              className={PRIMARY}
            >
              {isBusy ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-label={t("Attacking")} />
              ) : enemy ? (
                <FlagLabel country={enemy} />
              ) : (
                t("Pick who to attack")
              )}
            </button>
            <p className="px-4 text-center text-[13px] text-sub">
              {t("+{points} for {country}, −1 for {target}", {
                points: ATTACK_POINTS,
                country: home.name,
                target: enemy ? enemy.name : t("your target"),
              })}
            </p>
          </>
        )}
        {home && !isHome ? (
          <button
            type="button"
            onClick={() => onJoin(country)}
            className="press min-h-[44px] w-full rounded-full text-[15px] text-ink"
          >
            {t("Fight for {country} instead", { country: country.name })}
          </button>
        ) : null}
      </SheetBody>
    </Sheet>
  );
}

export const CountryDrawer = memo(CountryDrawerComponent);
export default CountryDrawer;
