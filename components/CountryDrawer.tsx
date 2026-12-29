"use client";

import { memo, useState } from "react";
import { Loader2 } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { Flag } from "@/components/Flag";
import { CooldownText } from "@/components/CooldownText";
import { Sheet, SheetBody } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import { COMPLAINT_SAVES_SECONDS, COOLDOWN_SECONDS } from "@/lib/complaints";
import { COIN_TICKER } from "@/lib/brand";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import { formatCompactNumber } from "@/lib/utils";
import { ATTACK_POINTS } from "@/lib/war";

const PRIMARY =
  "press flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-hover";
const SECONDARY =
  "press flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-fill px-5 text-[17px] font-semibold text-ink hover:bg-fill-strong";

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
  standing,
  complaint,
  nextAttackAt,
  isBusy,
  onClose,
  onJoin,
  onAttack,
  onPickTarget,
  onCallBackup,
  canComplain,
  isHolder,
  onHolderClick,
  onComplain,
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
  /** One line about the race, e.g. "3 points behind Germany". */
  standing: string;
  /** What it complains about most this hour, if it does. */
  complaint: string | null;
  nextAttackAt: string | null;
  isBusy: boolean;
  onClose: () => void;
  onJoin: (country: CountryDefinition) => void;
  onAttack: (target: CountryDefinition) => void;
  onPickTarget: () => void;
  onCallBackup: () => void;
  canComplain: boolean;
  isHolder: boolean;
  onHolderClick: () => void;
  onComplain: () => void;
}) {
  const current = { country: selected, score, rank, attacks, hits, standing, complaint };
  // Keep showing the last country while the sheet slides away.
  const [shown, setShown] = useState(current);
  if (
    selected &&
    (shown.country !== selected ||
      shown.score !== score ||
      shown.rank !== rank ||
      shown.attacks !== attacks ||
      shown.hits !== hits ||
      shown.standing !== standing ||
      shown.complaint !== complaint)
  ) {
    setShown(current);
  }
  const { country } = shown;
  if (!country) return null;

  const isHome = home?.code === country.code;
  // Nobody attacks their own country, not even from another side.
  const isOrigin = originCode === country.code;
  const isOwn = isHome || isOrigin;
  const enemy = isOwn ? target : country;

  return (
    <Sheet
      open={selected !== null}
      onClose={onClose}
      label={country.name}
      isClear
      header={
        <div className="flex items-center gap-3.5">
          <span className="text-[46px] leading-none" aria-hidden="true">
            <Flag country={country} isLarge />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[24px] leading-tight lg:text-[21px] font-bold tracking-[-0.022em] text-ink">
              {country.name}
            </h2>
            <p className="truncate text-[15px] text-sub tabular-nums">
              {shown.standing}
            </p>
          </div>
          <div className="shrink-0 text-right leading-none tabular-nums">
            <p className="text-[24px] font-bold tracking-[-0.022em] text-ink">
              {formatCompactNumber(shown.score)}
            </p>
            <p className="mt-1.5 text-[13px] text-sub">
              {shown.rank > 0 ? `Rank #${shown.rank}` : "Unranked"}
            </p>
          </div>
        </div>
      }
    >
      <SheetBody className="flex flex-col gap-2.5 pt-2 pb-5">
        <dl className="mb-1 divide-y divide-line rounded-[20px] bg-fill px-4 text-[15px] leading-snug tabular-nums">
          {[
            {
              label: "This hour",
              value: `${formatCompactNumber(shown.attacks)} ${shown.attacks === 1 ? "attack" : "attacks"}, hit ${formatCompactNumber(shown.hits)}×`,
            },
            ...(shown.complaint
              ? [{ label: "Complains about", value: shown.complaint }]
              : []),
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-sub">{label}</dt>
              <dd className="line-clamp-2 min-w-0 text-right font-semibold [overflow-wrap:anywhere] text-ink">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {isOwn ? (
          <p className="px-4 pb-1 text-center text-[15px] text-pretty text-ink">
            {isHome ? "This is your country" : `You are in ${country.name}`}, so you
            can&apos;t attack it.
          </p>
        ) : null}
        {!home ? (
          <>
            <button type="button" onClick={() => onJoin(country)} className={PRIMARY}>
              Fight for {country.name}
            </button>
            <p className="px-4 text-center text-[13px] text-sub">
              Attack other countries. The highest score wins every hour.
            </p>
          </>
        ) : nextAttackAt ? (
          <>
            <p className="pt-2 text-center text-[15px] text-sub">
              Reloading. Attack again in
            </p>
            <p className="pb-4 text-center text-[44px] leading-none font-bold tracking-tight text-accent-text tabular-nums">
              <CooldownText endsAt={nextAttackAt} />
            </p>
            {canComplain ? (
              <button type="button" onClick={onComplain} className={PRIMARY}>
                Complain, skip {COMPLAINT_SAVES_SECONDS} seconds
              </button>
            ) : null}
            <div className="flex gap-2">
              {isHolder ? null : (
                <button
                  type="button"
                  onClick={onHolderClick}
                  aria-label={`Hold $${HOLDER_MIN_USD} of ${COIN_TICKER} and attack every ${HOLDER_COOLDOWN_SECONDS} seconds`}
                  className={SECONDARY}
                >
                  <BrandLogo size={28} className="-ml-1 shrink-0 rounded-full" />
                  <span className="whitespace-nowrap">
                    Drop {COOLDOWN_SECONDS - HOLDER_COOLDOWN_SECONDS}s
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onCallBackup}
                aria-label="Call for backup on X"
                className={SECONDARY}
              >
                <XLogo className="h-[18px] w-[18px] shrink-0" />
                {isHolder ? "Call for backup" : "Backup"}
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
                <Loader2 className="h-5 w-5 animate-spin" aria-label="Attacking" />
              ) : enemy ? (
                <>
                  Attack <Flag country={enemy} /> {enemy.name}
                </>
              ) : (
                "Pick who to attack"
              )}
            </button>
            <p className="px-4 text-center text-[13px] text-sub">
              +{ATTACK_POINTS} for {home.name}, −1 for{" "}
              {enemy ? enemy.name : "your target"}
            </p>
          </>
        )}
        {home && !isHome ? (
          <button
            type="button"
            onClick={() => onJoin(country)}
            className="press min-h-[44px] w-full rounded-full text-[15px] text-accent-text"
          >
            Fight for {country.name} instead
          </button>
        ) : null}
      </SheetBody>
    </Sheet>
  );
}

export const CountryDrawer = memo(CountryDrawerComponent);
export default CountryDrawer;
