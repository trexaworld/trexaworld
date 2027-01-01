"use client";

import { useState } from "react";

import { Flag } from "@/components/Flag";
import { useT } from "@/components/LanguageProvider";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { realNow } from "@/lib/clock";
import { ROUND_MS, type RoundWinner } from "@/lib/rounds";

const SHOWN_AT_FIRST = 5;

/** Midnight of that day where the visitor is, to count days with. */
const dayOf = (atMs: number) => new Date(atMs).setHours(0, 0, 0, 0);

/** As the visitor's own clock says it: "21:00 – 22:00", and "yesterday" with it. */
function describeHour(language: string, startsAt: string): string {
  const clock = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit" });
  const atMs = Date.parse(startsAt);
  const daysAgo = Math.round((dayOf(realNow()) - dayOf(atMs)) / (24 * ROUND_MS));
  const span = `${clock.format(atMs)} – ${clock.format(atMs + ROUND_MS)}`;
  if (daysAgo <= 0) return span;
  const day = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  return `${day.format(-daysAgo, "day")}, ${span}`;
}

/** Who won the last hour, who won the one before it, and so on. */
export function RoundWinners({
  winners,
  onSelectCountry,
}: {
  /** Newest first. */
  winners: readonly RoundWinner[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);

  const when = (startsAt: string) => describeHour(t.language, startsAt);
  const games = winners.flatMap(({ startsAt, countryCode, score }) => {
    const country = getCountryByCode(countryCode);
    return country ? [{ startsAt, country, score }] : [];
  });
  const [last, ...before] = games;
  if (!last) return null;
  return (
    <section className="mb-7">
      <button
        type="button"
        onClick={() => onSelectCountry(last.country)}
        className="press flex w-full items-center gap-3.5 rounded-[18px] bg-gold px-4 py-3.5 text-start text-black"
      >
        <span className="text-[44px] leading-none"><Flag country={last.country} isLarge /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] leading-tight font-semibold opacity-75">
            {t("Last winner")}
          </span>
          <span className="board mt-1.5 line-clamp-2 text-[30px] leading-none break-words">
            {last.country.name}
          </span>
          <span className="mt-1 block text-[13px] leading-tight font-semibold tabular-nums opacity-75">
            {when(last.startsAt)}
          </span>
        </span>
        <span className="shrink-0 text-end">
          <span className="board block text-[40px] leading-none">{last.score}</span>
          <span className="block text-[13px] leading-none font-semibold opacity-75">
            {t("point|points", { n: last.score })}
          </span>
        </span>
      </button>
      <p className="px-4 pt-2 text-[13px] leading-snug text-sub">
        {t("Every time shown is your local time.")}
      </p>
      {before.length > 0 ? (
        <>
          <h3 className="board px-4 pt-5 pb-2.5 text-[27px] leading-none text-ink">
            {t("Games before that")}
          </h3>
          <ol className="group-list">
            {(showAll ? before : before.slice(0, SHOWN_AT_FIRST)).map(
              ({ startsAt, country, score }) => (
                <li key={startsAt}>
                  <button type="button" onClick={() => onSelectCountry(country)} className="row">
                    <span className="text-2xl leading-none"><Flag country={country} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-3 break-words hyphens-auto text-[17px] leading-snug text-ink">
                        {country.name}
                      </span>
                      <span className="block text-[13px] text-sub tabular-nums">
                        {when(startsAt)}
                      </span>
                    </span>
                    <span className="shrink-0 text-[15px] text-ink tabular-nums">
                      {t("{n} point|{n} points", { n: score })}
                    </span>
                  </button>
                </li>
              ),
            )}
          </ol>
          {before.length > SHOWN_AT_FIRST ? (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="press mt-1 min-h-11 w-full rounded-full text-[15px] font-semibold text-ink hover:bg-fill"
            >
              {showAll ? t("Show less") : t("Show all")}
            </button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
