"use client";

import { memo, useMemo, useState } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { AttackList } from "@/components/AttackFeed";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { PlayerRanking } from "@/components/PlayerRanking";
import { CooldownText } from "@/components/CooldownText";
import { Segments } from "@/components/Segments";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { X_HANDLE } from "@/lib/brand";
import {
  getWeekNumber,
  LAST_CALL_MS,
  ROUND_MS,
  type PastWeek,
  type WeekStanding,
} from "@/lib/rounds";
import { postOnX } from "@/lib/share";
import { cn, formatCompactNumber } from "@/lib/utils";
import {
  type Attack,
  type WarTallies,
} from "@/lib/war";

const PERIODS = [
  { id: "hour", label: "Hour" },
  { id: "players", label: "Players" },
  { id: "winners", label: "Winners" },
] as const;
export type RankingPeriod = (typeof PERIODS)[number]["id"];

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
  const t = useT();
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
            {t("{n} attack|{n} attacks", { n: attacks })},{" "}
            {hits === 0
              ? t("not hit this hour")
              : t("hit once|hit {n} times", { n: hits })}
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
            {t("point|points", { n: votes })}
          </span>
        </span>
      </button>
    </li>
  );
});

const PODIUM = 3;
/** Second, first, third, as they stand on one. */
const PLACES = [1, 0, 2] as const;
/** By rank, not by place: countries with the same points stand equally high. */
const STEPS = [
  { height: "h-[104px]", look: "from-[#ffd76a] to-[#e39a12]" },
  { height: "h-[74px]", look: "from-[#c9d0d8] to-[#8b949e]" },
  { height: "h-[54px]", look: "from-[#e8a06a] to-[#a8602c]" },
] as const;

/** The best three of this hour. */
function Podium({
  entries,
  onSelectCountry,
}: {
  /** Best first, only countries with points. */
  entries: readonly RankedCountryItem[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  return (
    <div className="mb-5 grid grid-cols-3 items-end gap-2 pt-1">
      {PLACES.map((place) => {
        const entry = entries[place];
        if (!entry) return <span key={place} />;
        const { country, votes, rank } = entry;
        const { height, look } = STEPS[rank - 1] ?? STEPS[2];
        return (
          <button
            key={place}
            type="button"
            onClick={() => onSelectCountry(country)}
            className="press flex min-w-0 flex-col items-center text-center"
          >
            <span className={cn("leading-none", rank === 1 ? "text-[60px]" : "text-[42px]")}>
              <Flag country={country} isLarge />
            </span>
            <span className="mt-2 line-clamp-2 max-w-full text-[15px] leading-tight font-semibold text-balance text-ink">
              {country.name}
            </span>
            <span className="mb-2 text-[13px] text-sub tabular-nums">
              {t("{n} point|{n} points", { n: votes })}
            </span>
            <span
              className={cn(
                "podium-step flex w-full items-start justify-center rounded-t-[16px] bg-linear-to-b pt-2.5 text-[26px] leading-none font-black text-black/65 tabular-nums",
                height,
                look,
              )}
            >
              {rank}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const WEEK_LEADERS_SHOWN = 5;

/** Who won the most hours of one week. */
function WeekRanking({
  number,
  isRunning = false,
  standings,
  onSelectCountry,
}: {
  number: number;
  isRunning?: boolean;
  /** Best first. */
  standings: readonly WeekStanding[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  return (
    <section className="mb-6">
      <h3 className="flex items-baseline justify-between px-4 pb-2.5">
        <span className="text-[20px] font-bold tracking-[-0.02em] text-ink">
          {t("Week {n}", { n: number })}
        </span>
        {isRunning ? (
          <span className="text-[15px] text-sub">{t("Still going")}</span>
        ) : null}
      </h3>
      <ol className="group-list">
        {(showAll ? standings : standings.slice(0, WEEK_LEADERS_SHOWN)).map(
          ({ countryCode, wins, score }, index) => {
            const country = getCountryByCode(countryCode);
            return country ? (
              <li key={countryCode}>
                <button
                  type="button"
                  onClick={() => onSelectCountry(country)}
                  className="row"
                >
                  <span
                    className={cn(
                      "w-5 shrink-0 text-center text-[17px] font-semibold tabular-nums",
                      index === 0 ? "text-accent-text" : "text-sub",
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
                      {t("{n} point|{n} points", { n: score })}
                    </span>
                  </span>
                  <span className="shrink-0 text-[17px] font-semibold text-ink tabular-nums">
                    {t("{n} hour|{n} hours", { n: wins })}
                  </span>
                </button>
              </li>
            ) : null;
          },
        )}
      </ol>
      {standings.length > WEEK_LEADERS_SHOWN ? (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="press mt-1 min-h-11 w-full rounded-full text-[15px] text-accent-text hover:bg-fill"
        >
          {showAll ? t("Show less") : t("Show all")}
        </button>
      ) : null}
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
  nickname,
  week,
  pastWeeks,
  attacks,
  war,
  roundEndsAt,
  onSelectCountry,
  onInstallClick,
  onShowPlayer,
}: {
  open: boolean;
  period: RankingPeriod;
  onPeriodChange: (period: RankingPeriod) => void;
  instant: boolean;
  onClose: () => void;
  entries: readonly RankedCountryItem[];
  nickname: string | null;
  /** Hours won since Monday, best first. */
  week: readonly WeekStanding[];
  /** Newest first. */
  pastWeeks: readonly PastWeek[];
  attacks: readonly Attack[];
  /** Attacks made and taken by country this hour. */
  war: WarTallies;
  roundEndsAt: string | null;
  onSelectCountry: (country: CountryDefinition) => void;
  onInstallClick: () => void;
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  const t = useT();
  const [showCalm, setShowCalm] = useState(false);

  const scoring = useMemo(
    () => entries.filter((entry) => entry.votes > 0),
    [entries],
  );
  const leader = scoring[0];
  const topScore = leader?.votes ?? 0;

  // The last moment of this round, so a week changes together with its hours.
  const thisWeek = roundEndsAt ? getWeekNumber(Date.parse(roundEndsAt) - 1) : 1;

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
      `${t("Winning the war on {handle} right now:", { handle: `@${X_HANDLE}` })}\n\n${top}\n\n${t("Is your country just going to watch?")}`,
    );
  };

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label={t("War ranking")}
      header={
        <div className="flex items-center justify-between gap-3">
          <SheetTitle
            title={t("Ranking")}
            subtitle={
              period === "winners" ? (
                t("Most hours won takes the week")
              ) : period === "players" ? (
                t("Most attacks in the last 24 hours")
              ) : (
                <>
                  {t("Ends in")}{" "}
                  <CooldownText endsAt={roundEndsAt} urgentMs={LAST_CALL_MS} />
                </>
              )
            }
          />
          {period === "hour" && scoring.length > 0 ? (
            <button
              type="button"
              onClick={shareRanking}
              aria-label={t("Post the ranking on X")}
              className="press flex h-10 shrink-0 items-center gap-2 rounded-full bg-fill px-4 text-[15px] max-[350px]:px-3 font-semibold text-ink hover:bg-fill-strong"
            >
              <XLogo className="h-4 w-4" />
              <span className="max-[350px]:hidden">{t("Post")}</span>
            </button>
          ) : null}
        </div>
      }
    >
      <SheetBody isTab>
        <Segments
          label={t("Period")}
          options={PERIODS}
          value={period}
          onChange={onPeriodChange}
        />

        {period === "hour" ? (
          <>
        {scoring.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
              {t("World peace, apparently")}
            </p>
            <p className="mt-1 text-[15px] text-sub">
              {t("The first attack takes first place.")}
            </p>
          </div>
        ) : null}

        {leader ? <Podium entries={scoring} onSelectCountry={onSelectCountry} /> : null}

        <ol className="group-list">
          {(showCalm ? entries : scoring).slice(Math.min(PODIUM, scoring.length)).map((entry) => (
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

        <AttackList attacks={roundAttacks} onShowPlayer={onShowPlayer} />

        {scoring.length < entries.length ? (
          <button
            type="button"
            onClick={() => setShowCalm((prev) => !prev)}
            className="press mt-3 min-h-[52px] w-full rounded-full text-[17px] text-accent-text hover:bg-fill"
          >
            {showCalm ? t("Hide countries without points") : t("Show every country")}
          </button>
        ) : null}
          </>
        ) : period === "players" ? (
          <PlayerRanking nickname={nickname} onShowPlayer={onShowPlayer} />
        ) : week.length > 0 || pastWeeks.length > 0 ? (
          <>
            {week.length > 0 ? (
              <WeekRanking
                number={thisWeek}
                isRunning
                standings={week}
                onSelectCountry={onSelectCountry}
              />
            ) : null}
            {pastWeeks.map(({ startsAt, top }) => (
              <WeekRanking
                key={startsAt}
                number={getWeekNumber(Date.parse(startsAt))}
                standings={top}
                onSelectCountry={onSelectCountry}
              />
            ))}
          </>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
              {t("No hour won yet")}
            </p>
            <p className="mt-1 text-[15px] text-sub">
              {t("Win an hour and your country leads the week.")}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onInstallClick}
          className="press install-only mt-3 min-h-11 w-full items-center justify-center rounded-full text-[15px] text-sub"
        >
          {t("Get the app")}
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
