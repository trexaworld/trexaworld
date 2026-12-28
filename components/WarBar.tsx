"use client";

import { memo, type ReactNode } from "react";

import { CooldownText } from "@/components/CooldownText";
import { AttackTicker } from "@/components/AttackFeed";
import { CountryRace } from "@/components/CountryRace";
import { XLogo } from "@/components/XLogo";
import {
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import type { AttackStream } from "@/lib/attackStream";
import type { RoundWinner } from "@/lib/rounds";
import { cn } from "@/lib/utils";
import type { Attack } from "@/lib/war";

/** Who is winning, the last hit, and the one button that matters. */
function WarBarComponent({
  chat,
  attacks,
  attackStream,
  isLoading,
  nextAttackAt,
  home,
  homeRank,
  isLocating,
  originCode,
  target,
  leader,
  rival,
  lastWinner,
  roundEndsAt,
  isBusy,
  isCovered,
  onPickCountry,
  onPickTarget,
  onAttack,
  onCallBackup,
  onOpenRanking,
}: {
  /** The way into the chat, or its latest messages for a moment. */
  chat: ReactNode;
  attacks: readonly Attack[];
  attackStream: AttackStream;
  isLoading: boolean;
  nextAttackAt: string | null;
  /** The country this visitor fights for. */
  home: CountryDefinition | null;
  /** 0 while it has no points. */
  homeRank: number;
  isLocating: boolean;
  /** Where they are connected from, when that is another country. */
  originCode: string | null;
  /** The strongest enemy, one tap away. */
  target: CountryDefinition | null;
  leader: RankedCountryItem | undefined;
  rival: RankedCountryItem | undefined;
  lastWinner: RoundWinner | undefined;
  roundEndsAt: string | null;
  isBusy: boolean;
  /** A country panel is open; on phones it takes this place. */
  isCovered: boolean;
  onPickCountry: () => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  onCallBackup: () => void;
  onOpenRanking: () => void;
}) {
  const hasRace = Boolean(leader && rival && rival.votes > 0);
  const isFreshRound = !leader || leader.votes === 0;
  const winner =
    isFreshRound && lastWinner
      ? getCountryByCode(lastWinner.countryCode)
      : undefined;
  const origin = originCode ? getCountryByCode(originCode) : undefined;

  return (
    <section
      aria-label="War"
      className="chrome pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)*0.6+5.5rem)] z-10 px-5"
    >
      <div
        className={cn(
          "flex flex-col items-center transition-opacity duration-200",
          isCovered && "max-lg:opacity-0",
        )}
      >
      {chat}
      {isFreshRound ? null : (
        <p className="surface rise-in mb-2 flex [@media(max-height:700px)]:hidden items-center gap-3.5 rounded-full px-3.5 py-1.5 text-[13px] leading-none font-medium text-ink">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent" />
            Attackers
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[#7d7674] dark:bg-black dark:ring-1 dark:ring-white/40"
            />
            Victims
          </span>
        </p>
      )}
      {hasRace && leader && rival ? (
        <CountryRace
          leader={leader}
          rival={rival}
          endsAt={roundEndsAt}
          onOpen={onOpenRanking}
        />
      ) : null}
      <div className="my-1.5 flex h-[66px] w-full max-w-[24rem] items-center justify-center text-center [@media(max-height:700px)]:h-[52px]">
        {isFreshRound ? (
          isLoading ? null : (
            <p className="rise-in text-[15px] leading-snug text-sub">
              <span className="block text-[20px] font-bold tracking-[-0.02em] text-ink">
                {winner
                  ? `${winner.flag} ${winner.name} won the last war`
                  : "Countries are at war"}
              </span>
              A new one just started. Strike first.
            </p>
          )
        ) : (
          <AttackTicker attacks={attacks} stream={attackStream} />
        )}
      </div>
      {home && nextAttackAt ? (
        <button
          type="button"
          onClick={onCallBackup}
          className="press surface pointer-events-auto mt-1 flex h-[52px] w-full max-w-[24rem] items-center justify-center gap-2.5 rounded-full text-[17px] font-semibold text-ink"
        >
          <XLogo className="h-[18px] w-[18px]" />
          Call for backup
        </button>
      ) : (
        <button
          type="button"
          disabled={isBusy || isLocating}
          onClick={
            home
              ? target
                ? () => onAttack(target)
                : onPickTarget
              : onPickCountry
          }
          className="press pointer-events-auto mt-1 h-[52px] w-full max-w-[24rem] truncate rounded-full bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-hover"
        >
          {home
            ? target
              ? `Attack ${target.flag} ${target.name}`
              : "Pick who to attack"
            : isLocating
              ? "Finding your country"
              : "Pick your country"}
        </button>
      )}
      <p className="mt-2 flex items-center gap-1.5 text-[13px] text-sub tabular-nums">
        <span>
          {home && nextAttackAt && homeRank > 0
            ? `${home.flag} ${home.name} is #${homeRank}, `
            : null}
          {home && nextAttackAt ? (
            <>
              attack again in <CooldownText endsAt={nextAttackAt} />
            </>
          ) : home ? (
            <button
              type="button"
              onClick={onPickCountry}
              className="press pointer-events-auto -my-3 py-3 text-center"
            >
              fighting for {home.flag}{" "}
              <span className="font-semibold text-ink">{home.name}</span>
              {homeRank > 0 ? `, #${homeRank}` : ""}
              {origin ? ` from ${origin.flag} ${origin.name}` : ""}
              <span className="text-accent-text"> Change</span>
            </button>
          ) : hasRace ? (
            "one attack a minute"
          ) : (
            <>
              war ends in <CooldownText endsAt={roundEndsAt} />
            </>
          )}
        </span>
      </p>
      </div>
    </section>
  );
}

export const WarBar = memo(WarBarComponent);
