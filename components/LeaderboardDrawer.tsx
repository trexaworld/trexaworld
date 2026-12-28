"use client";

import { memo, useMemo, useState } from "react";

import { Flag } from "@/components/Flag";
import { AttackList } from "@/components/AttackFeed";
import { CooldownText } from "@/components/CooldownText";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { X_HANDLE } from "@/lib/brand";
import {
  getWeek,
  hoursWon,
  LAST_CALL_MS,
  ROUND_MS,
  type RoundWinner,
  type WeekStanding,
} from "@/lib/rounds";
import { postOnX } from "@/lib/share";
import { cn, formatCompactNumber } from "@/lib/utils";
import {
  ATTACK_POINTS,
  HIT_POINTS,
  type Attack,
  type WarTallies,
} from "@/lib/war";

const PERIODS = [
  { id: "hour", label: "This hour" },
  { id: "week", label: "This week" },
  { id: "winners", label: "Winners" },
] as const;
export type RankingPeriod = (typeof PERIODS)[number]["id"];

/** In the visitor's own time zone. */
const HOUR = new Intl.DateTimeFormat("en", {
  hour: "numeric",
  minute: "2-digit",
});
const WINNER_TIME = new Intl.DateTimeFormat("en", {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

const LeaderboardRow = memo(function LeaderboardRow({
  country,
  votes,
  attacks,
  hits,
  rank,
  share,
  onSelectCountry,
}: {
  country: CountryDefinition;
  votes: number;
  /** Made and taken this hour. */
  attacks: number;
  hits: number;
  rank: number;
  share: number;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  return (
    <li className="cv-row">
      <button
        type="button"
        onClick={() => onSelectCountry(country)}
        className="row"
      >
        <span
          className={cn(
            "w-5 shrink-0 text-center text-[17px] font-semibold tabular-nums",
            rank > 0 && rank <= 3 ? "text-accent-text" : "text-sub",
          )}
        >
          {rank || "–"}
        </span>
        <span className="text-2xl leading-none"><Flag country={country} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] leading-snug text-ink">
            {country.name}
          </span>
          <span className="block truncate text-[13px] leading-snug text-sub tabular-nums">
            {formatCompactNumber(attacks)} {attacks === 1 ? "attack" : "attacks"},{" "}
            {hits === 0
              ? "never hit"
              : hits === 1
                ? "hit once"
                : `hit ${formatCompactNumber(hits)} times`}
          </span>
          <span className="mt-1 mb-0.5 block h-1 overflow-hidden rounded-full bg-fill">
            <span
              className="block h-full w-full origin-left rounded-full bg-accent transition-transform duration-500 ease-glide"
              style={{ transform: `scaleX(${share})` }}
            />
          </span>
        </span>
        <span className="w-14 shrink-0 text-right text-[20px] leading-none font-bold text-ink tabular-nums">
          {formatCompactNumber(votes)}
          <span className="mt-1 block text-[13px] leading-none font-normal text-sub">
            {votes === 1 ? "point" : "points"}
          </span>
        </span>
      </button>
    </li>
  );
});

/** Who won each hour, newest first. */
function WinnerList({
  winners,
  onSelectCountry,
}: {
  winners: readonly RoundWinner[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  return (
    <section>
      <p className="px-4 pb-2.5 text-[15px] text-sub">
        Who won each hour, newest first.
      </p>
      <ol className="group-list">
        {winners.map(({ startsAt, countryCode, score }) => {
          const country = getCountryByCode(countryCode);
          const start = Date.parse(startsAt);
          return country ? (
            <li key={startsAt}>
              <button
                type="button"
                onClick={() => onSelectCountry(country)}
                className="row"
              >
                <span className="text-[28px] leading-none"><Flag country={country} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] leading-snug text-ink">
                    {country.name}
                  </span>
                  <span className="block text-[13px] text-sub tabular-nums">
                    {WINNER_TIME.format(start)} to {HOUR.format(start + ROUND_MS)}
                  </span>
                </span>
                <span className="text-[15px] text-sub tabular-nums">
                  <span className="text-[17px] font-semibold text-ink">
                    {formatCompactNumber(score)}
                  </span>{" "}
                  {score === 1 ? "point" : "points"}
                </span>
              </button>
            </li>
          ) : null;
        })}
      </ol>
    </section>
  );
}

function LeaderboardDrawerComponent({
  open,
  period,
  onPeriodChange,
  instant,
  onClose,
  entries,
  winners,
  week,
  lastWeek,
  attacks,
  war,
  roundEndsAt,
  onSelectCountry,
  nickname,
  onNicknameClick,
  onInstallClick,
}: {
  open: boolean;
  period: RankingPeriod;
  onPeriodChange: (period: RankingPeriod) => void;
  instant: boolean;
  onClose: () => void;
  entries: readonly RankedCountryItem[];
  winners: readonly RoundWinner[];
  /** Hours won since Monday, best first. */
  week: readonly WeekStanding[];
  lastWeek: WeekStanding | null;
  attacks: readonly Attack[];
  /** Attacks made and taken by country this hour. */
  war: WarTallies;
  roundEndsAt: string | null;
  onSelectCountry: (country: CountryDefinition) => void;
  nickname: string | null;
  onNicknameClick: () => void;
  onInstallClick: () => void;
}) {
  const champion = lastWeek ? getCountryByCode(lastWeek.countryCode) : undefined;
  const [showCalm, setShowCalm] = useState(false);

  const scoring = useMemo(
    () => entries.filter((entry) => entry.votes > 0),
    [entries],
  );
  const topScore = scoring[0]?.votes ?? 0;

  // Changes with the round, so it is never more than an hour old.
  const weekEndsText = useMemo(() => {
    if (!roundEndsAt) return "Most hours won takes the week";
    const { endsAt } = getWeek(Date.parse(roundEndsAt) - 1);
    return `Most hours won. Ends ${WINNER_TIME.format(new Date(endsAt))}`;
  }, [roundEndsAt]);

  const roundAttacks = useMemo(() => {
    const startsAtMs = roundEndsAt ? Date.parse(roundEndsAt) - ROUND_MS : 0;
    return attacks.filter(({ at }) => Date.parse(at) >= startsAtMs);
  }, [attacks, roundEndsAt]);

  const shareRanking = () => {
    const top = scoring
      .slice(0, 3)
      .map(({ country, rank }) => `${rank}. ${country.flag} ${country.name}`)
      .join("\n");
    postOnX(
      `Winning the war on @${X_HANDLE} right now:\n\n${top}\n\nIs your country just going to watch?`,
    );
  };

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label="War ranking"
      header={
        <div className="flex items-center justify-between gap-3">
          <SheetTitle
            title="Ranking"
            subtitle={
              period === "week" ? (
                weekEndsText
              ) : (
                <>
                  Ends in{" "}
                  <CooldownText endsAt={roundEndsAt} urgentMs={LAST_CALL_MS} />
                </>
              )
            }
          />
          {period === "hour" && scoring.length > 0 ? (
            <button
              type="button"
              onClick={shareRanking}
              aria-label="Post the ranking on X"
              className="press flex h-10 shrink-0 items-center gap-2 rounded-full bg-fill px-4 text-[15px] font-semibold text-ink hover:bg-fill-strong"
            >
              <XLogo className="h-4 w-4" />
              Post
            </button>
          ) : null}
        </div>
      }
    >
      <SheetBody isTab>
        <div
          role="tablist"
          aria-label="Period"
          className="relative mb-4 grid grid-cols-3 rounded-full bg-fill p-1"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-panel shadow-float transition-transform dark:bg-fill-strong duration-[240ms] ease-glide"
            style={{ transform: `translate3d(${PERIODS.findIndex(({ id }) => id === period) * 100}%, 0, 0)` }}
          />
          {PERIODS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={period === id}
              onClick={() => onPeriodChange(id)}
              className="relative min-h-[40px] cursor-pointer rounded-full text-[15px] font-semibold text-ink"
            >
              {label}
            </button>
          ))}
        </div>

        {period === "hour" ? (
          <>
        {scoring.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
              World peace, apparently
            </p>
            <p className="mt-1 text-[15px] text-sub">
              The first attack takes first place.
            </p>
          </div>
        ) : null}

        <p className="px-4 pb-2.5 text-[15px] leading-snug text-pretty text-sub">
          Attack: +{ATTACK_POINTS} points. Get hit: −{HIT_POINTS}. The country with the
          most points wins the hour.
        </p>
        <ol className="group-list">
          {(showCalm ? entries : scoring).map((entry) => (
            <LeaderboardRow
              key={entry.country.code}
              country={entry.country}
              votes={entry.votes}
              attacks={war[entry.country.code]?.attacks ?? 0}
              hits={war[entry.country.code]?.hits ?? 0}
              rank={entry.rank}
              share={topScore > 0 ? entry.votes / topScore : 0}
              onSelectCountry={onSelectCountry}
            />
          ))}
        </ol>

        <AttackList attacks={roundAttacks} />

        {scoring.length < entries.length ? (
          <button
            type="button"
            onClick={() => setShowCalm((prev) => !prev)}
            className="press mt-3 min-h-[52px] w-full rounded-full text-[17px] text-accent-text hover:bg-fill"
          >
            {showCalm ? "Hide countries without points" : "Show every country"}
          </button>
        ) : null}
          </>
        ) : period === "winners" ? (
          winners.length > 0 ? (
            <WinnerList winners={winners} onSelectCountry={onSelectCountry} />
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
                Nobody has won yet
              </p>
              <p className="mt-1 text-[15px] text-sub">
                The first winner is crowned when this hour ends.
              </p>
            </div>
          )
        ) : (
          <>
            {champion && lastWeek ? (
              <button
                type="button"
                onClick={() => onSelectCountry(champion)}
                className="press mb-4 flex w-full items-center gap-4 rounded-[22px] bg-accent p-4 text-left text-white"
              >
                <span className="text-[44px] leading-none"><Flag country={champion} isLarge /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px]">Last week’s champion</span>
                  <span className="block truncate text-[22px] leading-tight font-bold tracking-[-0.02em]">
                    {champion.name}
                  </span>
                  <span className="block text-[13px]">{hoursWon(lastWeek.wins)}</span>
                </span>
              </button>
            ) : null}
            {week.length > 0 ? (
              <ol className="group-list">
                {week.map(({ countryCode, wins, score }, index) => {
                  const country = getCountryByCode(countryCode);
                  return country ? (
                    <li key={countryCode} className="cv-row">
                      <button
                        type="button"
                        onClick={() => onSelectCountry(country)}
                        className="row"
                      >
                        <span
                          className={cn(
                            "w-5 shrink-0 text-center text-[17px] font-semibold tabular-nums",
                            index < 3 ? "text-accent-text" : "text-sub",
                          )}
                        >
                          {index + 1}
                        </span>
                        <span className="text-2xl leading-none"><Flag country={country} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[17px] leading-snug text-ink">
                            {country.name}
                          </span>
                          <span className="block text-[13px] text-sub tabular-nums">
                            {formatCompactNumber(score)} points
                          </span>
                        </span>
                        <span className="shrink-0 text-[15px] font-semibold text-ink tabular-nums">
                          {hoursWon(wins)}
                        </span>
                      </button>
                    </li>
                  ) : null;
                })}
              </ol>
            ) : (
              <div className="px-6 py-12 text-center">
                <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
                  No hour won yet
                </p>
                <p className="mt-1 text-[15px] text-sub">
                  Win an hour and your country leads the week.
                </p>
              </div>
            )}

          </>
        )}
        <button
          type="button"
          onClick={onNicknameClick}
          className="press mt-5 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-full bg-cell px-5 text-[17px] text-ink"
        >
          <span className="truncate">{nickname ?? "No nickname yet"}</span>
          <span className="shrink-0 text-accent-text">
            {nickname ? "Change nickname" : "Pick one"}
          </span>
        </button>
        <button
          type="button"
          onClick={onInstallClick}
          className="press install-only mt-3 min-h-11 w-full items-center justify-center rounded-full text-[15px] text-sub"
        >
          Get the app
        </button>
      </SheetBody>
    </Sheet>
  );
}

export const LeaderboardDrawer = memo(
  LeaderboardDrawerComponent,
  // A closed panel has nothing to redraw; it catches up as it opens.
  (before, after) => !before.open && !after.open,
);
export default LeaderboardDrawer;
