"use client";

import { memo, useMemo, useState } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { AttackList } from "@/components/AttackFeed";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { CooldownText } from "@/components/CooldownText";
import { Segments } from "@/components/Segments";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { X_HANDLE } from "@/lib/brand";
import {
  getWeek,
  getWeekNumber,
  hoursWon,
  LAST_CALL_MS,
  ROUND_MS,
  type RoundWinner,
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
  { id: "week", label: "This week" },
  { id: "winners", label: "Winners" },
] as const;
export type RankingPeriod = (typeof PERIODS)[number]["id"];

/** In the visitor's own time zone. */
const hourIn = (language: string) =>
  new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit" });
const winnerTimeIn = (language: string) =>
  new Intl.DateTimeFormat(language, {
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

/** Who won each hour, newest first. */
function WinnerList({
  winners,
  onSelectCountry,
}: {
  winners: readonly RoundWinner[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  return (
    <section>
      <p className="px-4 pb-2.5 text-[15px] text-sub">
        {t("Who won each hour, newest first.")}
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
                    {winnerTimeIn(t.language).format(start)} –{" "}
                    {hourIn(t.language).format(start + ROUND_MS)}
                  </span>
                </span>
                <span className="text-[15px] text-sub tabular-nums">
                  <span className="text-[17px] font-semibold text-ink">
                    {formatCompactNumber(score)}
                  </span>{" "}
                  {t("point|points", { n: score })}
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
  onInstallClick,
  onShowPlayer,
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
  onInstallClick: () => void;
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  const t = useT();
  const champion = lastWeek ? getCountryByCode(lastWeek.countryCode) : undefined;
  const [showCalm, setShowCalm] = useState(false);

  const scoring = useMemo(
    () => entries.filter((entry) => entry.votes > 0),
    [entries],
  );
  const leader = scoring[0];
  const topScore = leader?.votes ?? 0;

  // Changes with the round, so it is never more than an hour old.
  const weekEndsText = useMemo(() => {
    if (!roundEndsAt) return t("Most hours won takes the week");
    const now = Date.parse(roundEndsAt) - 1;
    const { endsAt } = getWeek(now);
    return t("Week {n}, still going. Most hours won by {time} takes it.", {
      n: getWeekNumber(now),
      time: winnerTimeIn(t.language).format(new Date(endsAt)),
    });
  }, [roundEndsAt, t]);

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
              period === "week" ? (
                weekEndsText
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
              className="press flex h-10 shrink-0 items-center gap-2 rounded-full bg-fill px-4 text-[15px] font-semibold text-ink hover:bg-fill-strong"
            >
              <XLogo className="h-4 w-4" />
              {t("Post")}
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

        {leader ? (
          <button
            type="button"
            onClick={() => onSelectCountry(leader.country)}
            className="press mb-5 flex w-full flex-col items-center pt-2 text-center"
          >
            <span className="text-[84px] leading-none">
              <Flag country={leader.country} isLarge />
            </span>
            <span className="mt-4 max-w-full truncate text-[28px] leading-tight font-bold tracking-[-0.028em] text-ink">
              {leader.country.name}
            </span>
            <span className="text-[17px] text-sub tabular-nums">
              {scoring[1]?.votes === leader.votes
                ? t("Tied for first with {n} point|Tied for first with {n} points", { n: leader.votes })
                : t("Winning with {n} point|Winning with {n} points", { n: leader.votes })}
            </span>
          </button>
        ) : null}

        <ol className="group-list">
          {(showCalm ? entries : scoring).slice(leader ? 1 : 0).map((entry) => (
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
        ) : period === "winners" ? (
          winners.length > 0 ? (
            <WinnerList winners={winners} onSelectCountry={onSelectCountry} />
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
                {t("Nobody has won yet")}
              </p>
              <p className="mt-1 text-[15px] text-sub">
                {t("The first winner is crowned when this hour ends.")}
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
                  <span className="block text-[13px]">{t("Last week’s champion")}</span>
                  <span className="block truncate text-[22px] leading-tight font-bold tracking-[-0.02em]">
                    {champion.name}
                  </span>
                  <span className="block text-[13px]">{hoursWon(t, lastWeek.wins)}</span>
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
                            {index === 0 ? (
                              <span className="font-semibold text-accent-text">
                                {t("Leading")} ·{" "}
                              </span>
                            ) : null}
                            {t("{n} point|{n} points", { n: score })}
                          </span>
                        </span>
                        <span className="max-w-[76px] shrink-0 text-right text-[15px] min-[375px]:max-w-24 leading-tight font-semibold text-ink tabular-nums">
                          {hoursWon(t, wins)}
                        </span>
                      </button>
                    </li>
                  ) : null;
                })}
              </ol>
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

          </>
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
