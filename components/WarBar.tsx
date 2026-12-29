"use client";

import { memo } from "react";
import { ChevronDown, ChevronRight, MessageCircle, Pin, Swords } from "lucide-react";

import { AttackTicker } from "@/components/AttackFeed";
import { ChatBar } from "@/components/ChatBar";
import { CooldownText } from "@/components/CooldownText";
import { Flag } from "@/components/Flag";
import { LiveLine } from "@/components/LiveLine";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { TopCountries } from "@/components/TopCountries";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import type { AttackStream } from "@/lib/attackStream";
import type { ChatMessage } from "@/lib/chatStore";
import { COMPLAINT_SAVES_SECONDS } from "@/lib/complaints";
import { LAST_CALL_MS, type RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";
import { ATTACK_POINTS, type Attack } from "@/lib/war";

const MAIN =
  "press flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-5 leading-tight";

/** One side of the match: whose flag, how many points, and a way to change it. */
function Side({
  label,
  action,
  country,
  origin,
  points,
  isRight = false,
  onClick,
}: {
  label: string;
  action: string;
  country: CountryDefinition | null;
  /** Where they really are, pinned to a borrowed flag. */
  origin?: CountryDefinition | null;
  points: number;
  isRight?: boolean;
  onClick: () => void;
}) {
  const score = formatCompactNumber(points);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        country
          ? `${action}, now ${country.name} with ${score} ${points === 1 ? "point" : "points"}`
          : action
      }
      className={cn(
        "press flex min-w-0 flex-1 basis-0 flex-col py-1",
        isRight ? "items-end" : "items-start",
      )}
    >
      <span className="flex items-center gap-0.5 text-[13px] leading-none whitespace-nowrap text-sub">
        {label}
        <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.6} />
      </span>
      <span
        className={cn(
          "mt-2.5 flex items-center gap-3",
          isRight && "flex-row-reverse",
        )}
      >
        <span className="relative text-[50px] leading-none max-[350px]:text-[40px]">
          {country ? (
            <Flag country={country} isLarge />
          ) : (
            <span className="flex h-[46px] w-[62px] items-center justify-center rounded-[8px] bg-fill-strong text-[26px] font-bold text-ink">
              ?
            </span>
          )}
          {origin ? (
            <span className="absolute -right-2 -bottom-1.5 flex rounded-[5px] bg-ground p-0.5 text-[20px] leading-none">
              <Flag country={origin} />
            </span>
          ) : null}
        </span>
        {country ? (
          <span className="flex flex-col items-center gap-1 leading-none">
            <span
              key={score}
              className={cn(
                "rise-in font-bold tracking-[-0.04em] text-ink tabular-nums",
                score.length > 2 ? "text-[24px]" : "text-[36px]",
              )}
            >
              {score}
            </span>
            <span className="text-[12px] text-sub">
              {points === 1 ? "point" : "points"}
            </span>
          </span>
        ) : null}
      </span>
      <span className="mt-2 max-w-full truncate text-[17px] leading-[22px] font-semibold tracking-[-0.02em] text-ink max-[350px]:text-[15px]">
        {country?.name ?? "Pick one"}
      </span>
    </button>
  );
}

/** What pressing the button is good for, as the race stands. */
function goalFor(
  home: CountryDefinition,
  points: number,
  top: readonly RankedCountryItem[],
  isNew: boolean,
): string {
  const rival = top.find(({ country }) => country.code !== home.code)?.votes ?? 0;
  if (isNew || (points === 0 && rival === 0)) {
    return `+${ATTACK_POINTS} points for ${home.name}`;
  }
  if (points > rival) return `${home.name} is winning. Keep it there.`;
  const missing = rival - points + 1;
  return `${formatCompactNumber(missing)} ${missing === 1 ? "point" : "points"} to take the lead`;
}

/** The whole game in one breath, until someone has played once. */
function GoalLine() {
  return (
    <p className="min-w-0 flex-1 text-[15px] leading-snug text-sub">
      <span className="font-semibold text-ink">Attack to score.</span> The country
      with the most points wins the hour.
    </p>
  );
}

/**
 * The war as a match: two flags, the score, the clock, and one big button. On
 * phones it lies right on the page, under the thumb; where there is room it is
 * a panel beside the globe.
 */
function WarBarComponent({
  attacks,
  attackStream,
  chat,
  hasNewChat,
  isLoading,
  nextAttackAt,
  nextComplaintAt,
  home,
  origin,
  homePoints,
  targetPoints,
  isLocating,
  target,
  attacker,
  onHitBack,
  top,
  winners,
  roundEndsAt,
  isBusy,
  isCovered,
  isNew,
  isPinned,
  onTogglePin,
  onOpenChat,
  onPickCountry,
  onGoBack,
  onShowPlayer,
  onPickTarget,
  onAttack,
  onComplain,
  onCallBackup,
  onOpenRanking,
  onOpenWinners,
}: {
  attacks: readonly Attack[];
  attackStream: AttackStream;
  chat: readonly ChatMessage[] | null;
  hasNewChat: boolean;
  isLoading: boolean;
  nextAttackAt: string | null;
  nextComplaintAt: string | null;
  /** The country this visitor fights for. */
  home: CountryDefinition | null;
  /** Where they really are, when that is another country. */
  origin: CountryDefinition | null;
  homePoints: number;
  targetPoints: number;
  isLocating: boolean;
  target: CountryDefinition | null;
  /** Hit your country lately, and is not the target yet. */
  attacker: CountryDefinition | null;
  onHitBack: (country: CountryDefinition) => void;
  /** The best few with points; empty while a round is fresh. */
  top: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  roundEndsAt: string | null;
  isBusy: boolean;
  /** A page or a country card takes this place. */
  isCovered: boolean;
  /** Has never played: nobody attacks without a nickname. */
  isNew: boolean;
  isPinned: boolean;
  onTogglePin: () => void;
  onOpenChat: () => void;
  onPickCountry: () => void;
  onGoBack: () => void;
  onShowPlayer: (player: ShownPlayer | null) => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  onComplain: () => void;
  onCallBackup: () => void;
  onOpenRanking: () => void;
  onOpenWinners: () => void;
}) {
  return (
    <section
      aria-label="War"
      className={cn(
        "chrome pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)*0.6+5.5rem)] z-10 flex flex-col items-center px-5",
        "lg:inset-x-auto lg:top-[92px] lg:bottom-[6.5rem] lg:left-6 lg:w-[360px] lg:items-stretch lg:gap-2 lg:px-0",
        // Not just see-through: unseen buttons would still take the taps.
        isCovered && "invisible opacity-0",
      )}
    >
      <div aria-hidden="true" className="war-fade absolute inset-x-0 -top-14 -bottom-40 -z-10 lg:hidden" />
      <div className="pointer-events-auto mb-2 flex w-full max-w-[26rem] items-center gap-2 lg:hidden">
        {isNew ? (
          <GoalLine />
        ) : (
          <LiveLine
            attacks={attacks}
            stream={attackStream}
            chat={chat}
            onOpenRanking={onOpenRanking}
            onOpenChat={onOpenChat}
          />
        )}
        <button
          type="button"
          onClick={onTogglePin}
          aria-pressed={isPinned}
          aria-label={isPinned ? "Unpin the menu" : "Pin the menu"}
          className={cn(
            "press -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
            isPinned ? "text-accent-text" : "text-sub",
          )}
        >
          <Pin
            className={cn("h-5 w-5", isPinned ? "fill-current" : "rotate-45")}
            strokeWidth={2.2}
          />
        </button>
      </div>
      <div className="hidden lg:order-last lg:block">
        <ChatBar latest={chat} hasNew={hasNewChat} onOpen={onOpenChat} />
      </div>
      <div className="war-panel pointer-events-auto flex w-full max-w-[26rem] flex-col lg:min-h-0 lg:max-w-none lg:flex-1">
        <div className="hidden min-h-0 flex-1 flex-col overflow-hidden lg:flex">
          <TopCountries
            entries={top}
            winners={winners}
            endsAt={roundEndsAt}
            onOpen={onOpenRanking}
            onOpenWinners={onOpenWinners}
          />
          <div className="mb-2 min-h-0 flex-1 border-t border-line px-3 pt-2 [@media(max-height:680px)]:hidden">
            {isLoading ? null : (
              <AttackTicker
                attacks={attacks}
                winners={winners}
                roundEndsAt={roundEndsAt}
                stream={attackStream}
                onShowPlayer={onShowPlayer}
              />
            )}
          </div>
        </div>

        {home ? (
          <>
            <div className="flex shrink-0 items-center lg:px-2">
              <Side
                label="You fight for"
                action="Change your country"
                country={home}
                origin={origin}
                points={homePoints}
                onClick={onPickCountry}
              />
              <button
                type="button"
                onClick={onOpenRanking}
                aria-label="Open the ranking"
                className="press flex w-[68px] shrink-0 flex-col items-center gap-1.5 py-2 leading-none lg:invisible lg:w-4"
              >
                <span className="text-[12px] whitespace-nowrap text-sub">Winner in</span>
                <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
                  <CooldownText endsAt={roundEndsAt} urgentMs={LAST_CALL_MS} />
                </span>
                <span className="flex items-center text-[12px] font-semibold text-accent-text">
                  Ranking
                  <ChevronRight className="h-3 w-3" strokeWidth={2.8} />
                </span>
              </button>
              <Side
                label="You attack"
                action="Change who to attack"
                country={target}
                points={targetPoints}
                isRight
                onClick={onPickTarget}
              />
            </div>
            {origin ? (
              <button
                type="button"
                onClick={onGoBack}
                className="press mx-auto flex min-h-9 max-w-full shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] text-sub"
              >
                <span className="truncate">You are in {origin.name}.</span>
                <span className="shrink-0 font-semibold text-accent-text">
                  Fight for it again
                </span>
              </button>
            ) : attacker ? (
              <button
                type="button"
                onClick={() => onHitBack(attacker)}
                className="press mx-auto flex min-h-9 max-w-full shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] text-sub"
              >
                <span className="truncate">
                  <Flag country={attacker} /> {attacker.name} hit you.
                </span>
                <span className="shrink-0 font-semibold text-accent-text">Hit back</span>
              </button>
            ) : null}
          </>
        ) : null}

        {isNew ? (
          <div className="mt-2 hidden px-2 lg:block">
            <GoalLine />
          </div>
        ) : null}
        <div className="mt-3 flex shrink-0 gap-2.5">
          <button
            type="button"
            onClick={onOpenChat}
            aria-label="Open the world chat"
            className="press relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-chip text-ink lg:hidden"
          >
            <MessageCircle className="h-7 w-7" strokeWidth={2} />
            {hasNewChat ? (
              <span className="absolute top-3.5 right-3.5 h-3 w-3 rounded-full bg-accent ring-2 ring-chip" />
            ) : null}
          </button>
          {home && nextAttackAt && nextComplaintAt ? (
            <button
              type="button"
              onClick={onCallBackup}
              className={cn(MAIN, "bg-ink text-panel")}
            >
              <span className="flex items-center gap-2 text-[17px] font-semibold">
                <XLogo className="h-4 w-4" />
                Call for backup
              </span>
              <span className="text-[13px] tabular-nums">
                Next attack in <CooldownText endsAt={nextAttackAt} />
              </span>
            </button>
          ) : home && nextAttackAt ? (
            <button
              type="button"
              onClick={onComplain}
              className={cn(MAIN, "bg-ink text-panel")}
            >
              <span className="max-w-full truncate text-[17px] font-semibold">
                Complain, skip {COMPLAINT_SAVES_SECONDS} seconds
              </span>
              <span className="text-[13px] tabular-nums">
                Next attack in <CooldownText endsAt={nextAttackAt} />
              </span>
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
              aria-label={home && target ? `Attack ${target.name}` : undefined}
              className={cn(MAIN, "bg-accent text-white hover:bg-accent-hover")}
            >
              <span className="flex max-w-full items-center gap-2 text-[24px] font-bold tracking-[-0.02em]">
                {home ? <Swords className="h-5 w-5 shrink-0" strokeWidth={2.4} /> : null}
                <span className="truncate">
                  {home
                    ? target
                      ? "Attack"
                      : "Pick who to attack"
                    : isLocating
                      ? "Finding your country"
                      : "Pick your country"}
                </span>
              </span>
              {home && target ? (
                <span className="max-w-full truncate text-[13px]">
                  {goalFor(home, homePoints, top, isNew)}
                </span>
              ) : null}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export const WarBar = memo(WarBarComponent);
