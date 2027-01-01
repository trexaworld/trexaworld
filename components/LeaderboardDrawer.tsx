"use client";

import { memo, useMemo, useState, type ReactNode } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { AttackList } from "@/components/AttackFeed";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { PastWinners } from "@/components/PastWinners";
import { PlayerRanking } from "@/components/PlayerRanking";
import { RoundWinners } from "@/components/RoundWinners";
import { goalFor, NEAR_LEAD } from "@/components/AttackConsole";
import { RoundClock } from "@/components/CooldownText";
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
  ROUND_MS,
  type PastWeek,
  type RoundWinner,
  type WeekStanding,
} from "@/lib/rounds";
import { postOnX } from "@/lib/share";
import { cn, formatCompactNumber } from "@/lib/utils";
import { warPath } from "@/lib/warLink";
import {
  ATTACK_POINTS,
  HIT_POINTS,
  type Attack,
  type WarTallies,
} from "@/lib/war";

const PERIODS = [
  { id: "hour", label: "This hour" },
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
            "board w-5 shrink-0 text-center text-[24px] leading-none",
            rank > 0 && rank <= 3 ? "text-gold-text" : "text-sub",
          )}
        >
          {rank || "–"}
        </span>
        <span className="text-2xl leading-none"><Flag country={country} /></span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-3 break-words hyphens-auto text-[17px] leading-snug text-ink">
            {country.name}
          </span>
          <span className="block text-[13px] leading-snug text-sub tabular-nums">
            {t("{n} attack|{n} attacks", { n: attacks })} (+{attacks * ATTACK_POINTS}),{" "}
            {hits === 0
              ? t("not hit this hour")
              : `${t("hit once|hit {n} times", { n: hits })} (\u2066−${hits * HIT_POINTS}\u2069)`}
          </span>
          <span className="mt-1 mb-0.5 block h-1 overflow-hidden rounded-full bg-fill">
            <span
              className="block h-full w-full origin-left rtl:origin-right rounded-full bg-ink/70 transition-transform duration-500 ease-glide"
              style={{ transform: `scaleX(${share})` }}
            />
          </span>
        </span>
        <span className="w-14 shrink-0 text-end text-ink">
          <span className={cn("board block text-[28px] leading-none", votes < 0 && "text-accent-text")}>{formatCompactNumber(votes)}</span>
          <span className="mt-0.5 block text-[13px] leading-none font-normal text-sub">
            {t("point|points", { n: votes })}
          </span>
        </span>
      </button>
    </li>
  );
});

/** What this is about, in one breath. */
function Rule({ children }: { children: ReactNode }) {
  return <p className="mb-4 px-1 text-[15px] leading-snug text-pretty text-sub">{children}</p>;
}

/** The visitor's own side, and what it takes to win. */
function OwnCountry({
  entry,
  lead,
  scoring,
  onSelectCountry,
}: {
  entry: RankedCountryItem;
  /** Best first, only countries with points. */
  scoring: readonly RankedCountryItem[];
  /** How many points the first one is ahead of it, or it of the second. */
  lead: number;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const { country, votes, rank } = entry;
  const isFirst = rank === 1;
  return (
    <button
      type="button"
      onClick={() => onSelectCountry(country)}
      className={cn(
        "press mb-5 flex w-full items-center gap-3 rounded-[18px] px-3.5 py-3 text-start",
        isFirst ? "bg-gold text-black" : "bg-ink text-page",
      )}
    >
      <span className="text-[36px] leading-none"><Flag country={country} isLarge /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] leading-tight font-semibold opacity-70">
          {t("Your country")}
          {rank > 0 ? ` · ${t("Rank #{rank}", { rank: String(rank) })}` : null}
        </span>
        <span className="mt-0.5 block text-[16px] leading-tight font-bold text-pretty">
          {isFirst
            ? lead > 0
              ? t("Winning by {n} point|Winning by {n} points", { n: lead })
              : t("Winning now")
            : lead > NEAR_LEAD
              ? goalFor(t, country, votes, scoring)
              : t("{n} more attack takes the lead|{n} more attacks take the lead", {
                  n: Math.floor(lead / ATTACK_POINTS) + 1,
                })}
        </span>
      </span>
      <span className="board shrink-0 text-[40px] leading-none">{formatCompactNumber(votes)}</span>
    </button>
  );
}

const PODIUM = 3;
/** Second, first, third, as they stand on one. */
const PLACES = [1, 0, 2] as const;
/** By rank, not by place: countries with the same points stand equally high. */
const STEPS = [
  { height: "h-[168px]", metal: "bg-[#ffc531]" },
  { height: "h-[132px]", metal: "bg-[#c3cbd4]" },
  { height: "h-[104px]", metal: "bg-[#d58a52]" },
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
        const { height, metal } = STEPS[rank - 1] ?? STEPS[2];
        return (
          <button
            key={place}
            type="button"
            onClick={() => onSelectCountry(country)}
            className="press min-w-0 text-start"
          >
            <span className={cn("podium-step relative block overflow-hidden rounded-[16px]", height)}>
              <span aria-hidden="true" className="duel-flag">
                <Flag country={country} isLarge />
              </span>
              <span aria-hidden="true" className="duel-shade" />
              <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-[5px]", metal)} />
              <span
                className={cn(
                  "board absolute top-0 left-2.5 rounded-b-[8px] px-2 pt-2 pb-1 text-[26px] leading-none text-black",
                  metal,
                )}
              >
                {rank}
              </span>
              <span className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                <span className="board line-clamp-2 text-[22px] leading-[0.88] break-words">
                  {country.name}
                </span>
                <span className="mt-1 block text-[13px] leading-tight font-semibold text-white/85 tabular-nums">
                  {t("{n} point|{n} points", { n: votes })}
                </span>
              </span>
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
  endsAt,
  standings,
  onSelectCountry,
}: {
  number: number;
  /** Only for the week that is still being fought. */
  endsAt?: string;
  /** Best first. */
  standings: readonly WeekStanding[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const champion = !endsAt && standings[0] ? getCountryByCode(standings[0].countryCode) : null;
  return (
    <section className="mb-6">
      <h3 className="flex items-baseline justify-between px-4 pb-2.5">
        <span className="board shrink-0 text-[27px] leading-none text-ink">
          {t("Week {n}", { n: number })}
        </span>
        {endsAt ? (
          <span className="ps-3 text-end text-[13px] text-sub tabular-nums">
            {t("Ends: {when}", {
              when: new Intl.DateTimeFormat(t.language, {
                weekday: "long",
                hour: "numeric",
                minute: "2-digit",
              }).format(Date.parse(endsAt)),
            })}
          </span>
        ) : champion ? (
          <span className="min-w-0 ps-3 text-end text-[13px] font-semibold text-balance text-gold-text">
            {t("{country} won the week", { country: champion.name })}
          </span>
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
                      "board w-5 shrink-0 text-center text-[24px] leading-none",
                      index === 0 ? "text-gold-text" : "text-sub",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="text-2xl leading-none"><Flag country={country} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-3 break-words hyphens-auto text-[17px] leading-snug text-ink">
                      {country.name}
                    </span>
                    <span className="block text-[13px] text-sub tabular-nums">
                      {hoursWon(t, wins)} · {t("{n} point|{n} points", { n: score })}
                    </span>
                  </span>
                  <span aria-hidden="true" className="board shrink-0 text-[28px] leading-none text-ink">
                    {wins}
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
          className="press mt-1 min-h-11 w-full rounded-full text-[15px] font-semibold text-ink hover:bg-fill"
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
  home,
  nickname,
  winners,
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
  /** The side of this visitor. */
  home: CountryDefinition | null;
  nickname: string | null;
  /** Of the last hours, newest first. */
  winners: readonly RoundWinner[];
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
  // Hit so often that nothing is left is still in the war.
  const fighting = useMemo(
    () => entries.filter(({ country, votes }) => votes > 0 || war[country.code]),
    [entries, war],
  );
  const leader = scoring[0];
  const topScore = leader?.votes ?? 0;
  const own = home ? entries.find(({ country }) => country.code === home.code) : undefined;
  const ownLead =
    own?.rank === 1 ? own.votes - (scoring[1]?.votes ?? 0) : topScore - (own?.votes ?? 0);

  // The last moment of this round, so a week changes together with its hours.
  const thisWeek = roundEndsAt ? getWeekNumber(Date.parse(roundEndsAt) - 1) : 1;
  const weekEndsAt = roundEndsAt ? getWeek(Date.parse(roundEndsAt) - 1).endsAt : undefined;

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
      leader && warPath(leader.country, "lead"),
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
                  <RoundClock endsAt={roundEndsAt} />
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
        {own && leader ? (
          <OwnCountry entry={own} lead={ownLead} scoring={scoring} onSelectCountry={onSelectCountry} />
        ) : null}
        {fighting.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="board text-[27px] leading-none text-ink">
              {roundEndsAt ? t("World peace, apparently") : t("Loading the war")}
            </p>
            {roundEndsAt ? (
              <p className="mt-1 text-[15px] text-sub">
                {t("The first attack takes first place.")}
              </p>
            ) : null}
          </div>
        ) : null}

        {leader ? <Podium entries={scoring} onSelectCountry={onSelectCountry} /> : null}

        <ol className="group-list">
          {(showCalm ? entries : fighting).slice(Math.min(PODIUM, scoring.length)).map((entry) => (
            <LeaderboardRow
              key={entry.country.code}
              country={entry.country}
              votes={entry.votes}
              attacks={war[entry.country.code]?.attacks ?? 0}
              hits={war[entry.country.code]?.hits ?? 0}
              rank={entry.rank}
              share={topScore > 0 ? Math.max(0, entry.votes) / topScore : 0}
              onSelectCountry={onSelectCountry}
            />
          ))}
        </ol>

        {/* Who is ahead comes first; what it means and who won before, below. */}
        <div className="pt-5 pb-3">
          <PastWinners
            winners={winners}
            onOpen={() => onPeriodChange("winners")}
            className="w-full rounded-[18px] bg-cell px-4"
          />
        </div>
        <Rule>
          {t("Every attack is +{points} for your country and −{hit} for theirs. When the clock hits zero, first place wins the hour.", {
            points: ATTACK_POINTS,
            hit: HIT_POINTS,
          })}
        </Rule>

        <AttackList attacks={roundAttacks} onShowPlayer={onShowPlayer} />

        {fighting.length < entries.length ? (
          <button
            type="button"
            onClick={() => setShowCalm((prev) => !prev)}
            className="press mt-3 min-h-[52px] w-full rounded-[18px] text-[17px] font-semibold text-ink hover:bg-fill"
          >
            {showCalm ? t("Show less") : t("Show every country")}
          </button>
        ) : null}
          </>
        ) : period === "players" ? (
          <PlayerRanking nickname={nickname} onShowPlayer={onShowPlayer} />
        ) : winners.length > 0 || week.length > 0 || pastWeeks.length > 0 ? (
          <>
            <Rule>
              {t("Every hour has one winner. The country that wins the most hours takes the week.")}
            </Rule>
            <RoundWinners winners={winners} onSelectCountry={onSelectCountry} />
            {week.length > 0 ? (
              <WeekRanking
                number={thisWeek}
                endsAt={weekEndsAt}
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
            <p className="board text-[27px] leading-none text-ink">
              {roundEndsAt ? t("No hour won yet") : t("Loading the war")}
            </p>
            {roundEndsAt ? (
              <p className="mt-1 text-[15px] text-sub">
                {t("Win an hour and your country leads the week.")}
              </p>
            ) : null}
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
