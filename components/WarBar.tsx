"use client";

import { memo, type ReactNode } from "react";
import { ArrowLeftRight, ChevronUp, MessageCircle, Pencil } from "lucide-react";

import { Flag } from "@/components/Flag";
import { CooldownText } from "@/components/CooldownText";
import { AttackTicker } from "@/components/AttackFeed";
import { TopCountries } from "@/components/TopCountries";
import { XLogo } from "@/components/XLogo";
import {
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import type { AttackStream } from "@/lib/attackStream";
import type { RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";
import type { Attack } from "@/lib/war";

/** Who you are, plainly a button: what it holds, and a sign that it changes. */
function ProfileButton({
  label,
  action,
  icon,
  onClick,
  children,
}: {
  label: string;
  action: string;
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={action}
      className="press surface pointer-events-auto flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-full pr-2 pl-5 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] leading-tight text-sub">
          {label}
        </span>
        <span className="block truncate text-[15px] leading-tight font-semibold text-ink">
          {children}
        </span>
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fill text-ink">
        {icon}
      </span>
    </button>
  );
}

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
  top,
  winners,
  nickname,
  onNicknameClick,
  roundEndsAt,
  isBusy,
  isCovered,
  isCompact,
  activeUsers,
  hasNewChat,
  onOpenChat,
  onExpand,
  onCollapse,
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
  /** The best three with points; empty while a round is fresh. */
  top: readonly RankedCountryItem[];
  nickname: string | null;
  onNicknameClick: () => void;
  /** Newest first. */
  winners: readonly RoundWinner[];
  roundEndsAt: string | null;
  isBusy: boolean;
  /** A country panel is open; on phones it takes this place. */
  isCovered: boolean;
  /** After the opening the board folds into one line, clear of the globe. */
  isCompact: boolean;
  activeUsers: number;
  hasNewChat: boolean;
  onOpenChat: () => void;
  onExpand: () => void;
  /** Null while the opening still shows everything. */
  onCollapse: (() => void) | null;
  onPickCountry: () => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  onCallBackup: () => void;
  onOpenRanking: () => void;
}) {
  const isFreshRound = top.length === 0;
  const lastWinner = winners[0];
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
          "flex flex-col items-center transition-[opacity,visibility] duration-200",
          // Not just see-through: unseen buttons would still take the taps.
          isCovered && "max-lg:invisible max-lg:opacity-0",
        )}
      >
      {chat}
      {isCompact ? (
        <div className="rise-in flex w-full max-w-[24rem] gap-2">
          <button
            type="button"
            onClick={onOpenChat}
            aria-label="Open the world chat"
            className="press surface pointer-events-auto relative flex h-11 shrink-0 items-center gap-2 rounded-full pr-4 pl-3.5 text-[15px] font-semibold text-ink"
          >
            <MessageCircle className="h-5 w-5 text-accent-text" strokeWidth={2.4} />
            Chat
            <span className="flex items-center gap-1 text-[13px] text-up tabular-nums">
              <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-live" />
              {formatCompactNumber(activeUsers)}
            </span>
            {hasNewChat ? (
              <span className="absolute top-2 left-7 h-2.5 w-2.5 rounded-full bg-live ring-2 ring-panel" />
            ) : null}
          </button>
          <button
            type="button"
            onClick={onExpand}
            aria-label="Show the leaderboard"
            className="press surface pointer-events-auto flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-4 text-[15px] font-semibold text-ink tabular-nums"
          >
            {isFreshRound ? (
              <span className="min-w-0 flex-1 truncate text-left">
                {winner ? (
                  <>
                    <Flag country={winner} /> won, new war
                  </>
                ) : (
                  "Leaderboard"
                )}
              </span>
            ) : (
              <span className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
                {top.map(({ country, votes }) => (
                  <span key={country.code} className="flex shrink-0 items-center gap-1.5">
                    <span className="text-[18px] leading-none">
                      <Flag country={country} />
                    </span>
                    {formatCompactNumber(votes)}
                  </span>
                ))}
              </span>
            )}
            <ChevronUp className="h-4 w-4 shrink-0 text-sub" strokeWidth={2.6} />
          </button>
        </div>
      ) : (
      <>
      {isFreshRound && winners.length === 0 ? null : (
        <TopCountries
          entries={top}
          winners={winners}
          endsAt={roundEndsAt}
          onOpen={onOpenRanking}
          onCollapse={onCollapse}
        />
      )}
      <div className="my-1.5 flex h-[66px] w-full max-w-[24rem] items-center justify-center text-center [@media(max-height:700px)]:h-[52px]">
        {isFreshRound ? (
          isLoading ? null : (
            <p className="rise-in text-[15px] leading-snug text-sub">
              <span className="block text-[20px] font-bold tracking-[-0.02em] text-ink">
                {winner ? (
                  <>
                    <Flag country={winner} /> {winner.name} won the last war
                  </>
                ) : (
                  "Countries are at war"
                )}
              </span>
              A new one just started. Strike first.
            </p>
          )
        ) : (
          <AttackTicker
            attacks={attacks}
            winners={winners}
            roundEndsAt={roundEndsAt}
            stream={attackStream}
          />
        )}
      </div>
      </>
      )}
      {home && nextAttackAt ? (
        <button
          type="button"
          onClick={onCallBackup}
          className="press surface pointer-events-auto mt-2 flex h-[52px] w-full max-w-[24rem] items-center justify-center gap-2.5 rounded-full text-[17px] font-semibold text-ink"
        >
          <XLogo className="h-[18px] w-[18px] shrink-0" />
          <span className="flex flex-col items-start leading-tight">
            Call for backup
            <span className="text-[12px] font-medium text-sub tabular-nums">
              attack again in <CooldownText endsAt={nextAttackAt} />
            </span>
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
          className="press pointer-events-auto mt-2 h-[52px] w-full max-w-[24rem] truncate rounded-full bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-hover"
        >
          {home && target ? (
            <>
              Attack <Flag country={target} /> {target.name}
            </>
          ) : home ? (
            "Pick who to attack"
          ) : isLocating ? (
            "Finding your country"
          ) : (
            "Pick your country"
          )}
        </button>
      )}
      {home ? (
        <div className="mt-2 flex w-full max-w-[24rem] gap-2">
          <ProfileButton
            label="Nickname"
            action={nickname ? `Change your nickname, ${nickname}` : "Pick a nickname"}
            icon={<Pencil className="h-4 w-4" strokeWidth={2.4} />}
            onClick={onNicknameClick}
          >
            {nickname ?? "Pick one"}
          </ProfileButton>
          <ProfileButton
            label={
              origin
                ? `From ${origin.name}, for`
                : homeRank > 0
                  ? `Fighting for #${homeRank}`
                  : "Fighting for"
            }
            action={`Change your country, ${home.name}`}
            icon={<ArrowLeftRight className="h-4 w-4" strokeWidth={2.4} />}
            onClick={onPickCountry}
          >
            <Flag country={home} /> {home.name}
          </ProfileButton>
        </div>
      ) : (
        <p className="mt-2 text-center text-[13px] text-sub tabular-nums">
          {isFreshRound ? (
            <>
              war ends in <CooldownText endsAt={roundEndsAt} />
            </>
          ) : (
            "one attack a minute"
          )}
        </p>
      )}
      </div>
    </section>
  );
}

export const WarBar = memo(WarBarComponent);
