"use client";

import { memo, useRef, type ReactNode } from "react";

import { useT } from "@/components/LanguageProvider";
import { AttackConsole } from "@/components/AttackConsole";
import { AttackTicker } from "@/components/AttackFeed";
import { WinnersLine } from "@/components/PastWinners";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { TopCountries } from "@/components/TopCountries";
import type { CountryDefinition } from "@/data/countries";
import { useLargeLetters } from "@/hooks/useLargeLetters";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import type { AttackStream } from "@/lib/attackStream";
import type { RoundWinner } from "@/lib/rounds";
import { cn } from "@/lib/utils";
import type { Attack } from "@/lib/war";

/** Who is winning, who won before, the last hits, and the button that matters. */
function WarBarComponent({
  attacks,
  attackStream,
  chat,
  isLoading,
  nextAttackAt,
  boostPace,
  boostEndsAt,
  blocked,
  nickname,
  home,
  origin,
  homePoints,
  isLocating,
  target,
  top,
  fighting,
  winners,
  roundEndsAt,
  isHolder,
  isBusy,
  isCovered,
  onShowProfile,
  onPickCountry,
  onShowPlayer,
  onPickTarget,
  onAttack,
  hitter,
  onHitBack,
  onSpeedUp,
  onOpenRanking,
  onOpenWinners,
}: {
  attacks: readonly Attack[];
  attackStream: AttackStream;
  /** The way into the chat, with new messages popping up. */
  chat: ReactNode;
  isLoading: boolean;
  nextAttackAt: string | null;
  /** Seconds between two attacks while they are fast. */
  boostPace: number | null;
  /** When the usual wait is back. */
  boostEndsAt: string | null;
  /** Why this connection may only watch. */
  blocked: string | null;
  nickname: string | null;
  /** The country this visitor fights for. */
  home: CountryDefinition | null;
  /** Where they really are, when that is another country. */
  origin: CountryDefinition | null;
  homePoints: number;
  isLocating: boolean;
  target: CountryDefinition | null;
  /** The best few with points; empty while a round is fresh. */
  top: readonly RankedCountryItem[];
  /** Everybody who attacked or was hit this hour. */
  fighting: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  roundEndsAt: string | null;
  isHolder: boolean;
  isBusy: boolean;
  /** A page or a country card takes this place. */
  isCovered: boolean;
  onShowProfile: () => void;
  onPickCountry: () => void;
  onShowPlayer: (player: ShownPlayer | null) => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  hitter: CountryDefinition | null;
  onHitBack: (country: CountryDefinition) => void;
  onSpeedUp: () => void;
  onOpenRanking: () => void;
  onOpenWinners: () => void;
}) {
  const t = useT();
  const scores = useRef<HTMLDivElement | null>(null);
  // Then the chat would end up on the buttons above: what is only nice to know makes room.
  const isLarge = useLargeLetters(scores);
  return (
    <section
      aria-label={t("War")}
      className={cn(
        "chrome pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)*0.6+4.25rem)] z-10 mx-auto flex max-w-[26rem] flex-col gap-2 px-4",
        "lg:top-[92px] lg:right-auto lg:bottom-[6.5rem] lg:left-(--side-left) lg:mx-0 lg:w-[360px] lg:max-w-none lg:px-0",
        // Not just see-through: unseen buttons would still take the taps.
        isCovered && "invisible opacity-0",
      )}
    >
      <div className="short:absolute short:top-0 short:start-4 lg:relative lg:order-last flat:absolute flat:-top-[70px] flat:left-[204px] rtl:flat:left-[150px]">{chat}</div>
      <div className="relative flex min-h-0 flex-col gap-2 lg:static lg:flex-1 lg:[@media(max-height:675px)]:grow-0 lg:[@media(max-height:675px)]:basis-auto flat:mt-auto flat:flex-none lg:rounded-[24px] lg:bg-panel lg:p-2 lg:shadow-(--float)">
        {/* Behind the chat's line too, but not behind what pops up above it. */}
        <div
          aria-hidden="true"
          className="war-fade absolute -inset-x-[50vw] -top-[4.5rem] -bottom-40 -z-10 short:-top-8 lg:hidden"
        />
        {/* On its side a phone has its free row at the top, between the name and the coin. */}
        <div ref={scores} className={cn("flat:absolute flat:-top-[70px] flat:left-[256px] flat:w-[calc(100vw-422px-var(--side-left)-var(--side-right))] rtl:flat:left-[202px]", isLarge && "[--clock-most:none]")}>
          <TopCountries
            entries={fighting}
            homeCode={home?.code ?? null}
            winners={winners}
            endsAt={roundEndsAt}
            isLoading={isLoading}
            onOpen={onOpenRanking}
            onOpenWinners={onOpenWinners}
          />
        </div>
        <div className={cn("shrink-0 short:hidden lg:hidden flat:hidden", isLarge && "hidden")}>
          <WinnersLine winners={winners} onOpen={onOpenWinners} />
        </div>
        <div className={cn("h-[22px] shrink-0 px-0.5 short:hidden lg:px-4 lg:h-auto lg:min-h-0 lg:flex-1 lg:border-t lg:border-line lg:pt-2 lg:[@media(max-height:675px)]:hidden flat:hidden", isLarge && "max-lg:hidden")}>
          <AttackTicker
            attacks={attacks}
            winners={winners}
            roundEndsAt={roundEndsAt}
            stream={attackStream}
            onShowPlayer={onShowPlayer}
          />
        </div>
        <AttackConsole
          home={home}
          origin={origin}
          target={target}
          nickname={nickname}
          homePoints={homePoints}
          top={top}
          nextAttackAt={nextAttackAt}
          isLocating={isLocating}
          isBusy={isBusy}
          isHolder={isHolder}
          boostPace={boostPace}
          boostEndsAt={boostEndsAt}
          blocked={blocked}
          onShowProfile={onShowProfile}
          onPickCountry={onPickCountry}
          onPickTarget={onPickTarget}
          onAttack={onAttack}
          hitter={hitter}
          onHitBack={onHitBack}
          onSpeedUp={onSpeedUp}
        />
      </div>
    </section>
  );
}

export const WarBar = memo(WarBarComponent);
