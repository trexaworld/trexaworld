"use client";

import { createElement, useEffect, useEffectEvent, useRef } from "react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { X_HANDLE } from "@/lib/brand";
import {
  getWeek,
  hoursWon,
  ROUND_MS,
  type RoundWinner,
  type WeekStanding,
} from "@/lib/rounds";
import { postOnX } from "@/lib/share";
import type { Translate } from "@/lib/languages/translate";
import { warPath } from "@/lib/warLink";

export interface Victory {
  country: CountryDefinition;
  won: "won" | "week";
  description: string;
}

export function postVictory(t: Translate, { country, won }: Victory) {
  postOnX(
    `${country.flag} ${victoryTitle(t, { country, won })}.\n\n${t("A new war has started. Pick a side.")} @${X_HANDLE}`,
    warPath(country, won),
  );
}

const victoryTitle = (t: Translate, { country, won }: Pick<Victory, "country" | "won">) =>
  won === "week"
    ? t("{country} won the week", { country: country.name })
    : t("{country} won the hour", { country: country.name });

/** For whoever is in the middle of something else. */
export function announceVictory(t: Translate, victory: Victory) {
  const { country, won, description } = victory;
  toast(victoryTitle(t, victory), {
    icon: createElement(Flag, { country }),
    description,
    duration: won === "week" ? 15_000 : 9_000,
    action: {
      label: t("Post"),
      onClick: () => postVictory(t, victory),
    },
  });
}

/** The winner of a week's last hour may be written down a moment after the bell. */
const WEEK_WAIT_MS = 12_000;

/** Tells who won, to everyone who was there at the bell. */
export function useWinnerNews(
  winners: readonly RoundWinner[],
  week: readonly WeekStanding[],
  lastWeek: WeekStanding | null,
  roundEndsAt: string | null,
  isLoading: boolean,
  onVictory: (victory: Victory) => void,
) {
  const t = useT();
  const tell = useEffectEvent(onVictory);
  const lastRoundRef = useRef<string | null>(null);
  const weekRef = useRef<string | null>(null);
  /** The new week whose champion has been told. */
  const toldWeekRef = useRef<string | null>(null);

  const tellWeek = useEffectEvent((newWeek: string) => {
    const champion = lastWeek && getCountryByCode(lastWeek.countryCode);
    if (!champion || toldWeekRef.current === newWeek) return false;
    toldWeekRef.current = newWeek;
    tell({
      country: champion,
      won: "week",
      description: `${hoursWon(t, lastWeek.wins)}. ${t("A new week has started.")}`,
    });
    return true;
  });

  // Nobody may have attacked in the week's last hour; the week still has a winner.
  useEffect(() => {
    if (isLoading || !roundEndsAt) return;
    const { startsAt } = getWeek(Date.parse(roundEndsAt) - 1);
    const known = weekRef.current;
    weekRef.current = startsAt;
    if (known === null || startsAt <= known) return;
    const timer = window.setTimeout(() => tellWeek(startsAt), WEEK_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [isLoading, roundEndsAt]);

  useEffect(() => {
    if (isLoading) return;
    const [winner] = winners;
    const known = lastRoundRef.current;
    lastRoundRef.current = winner?.startsAt ?? "";
    if (known === null || !winner || winner.startsAt <= known) return;
    const country = getCountryByCode(winner.countryCode);
    if (!country) return;

    // The first bell of a week ends the week before it.
    const wonAt = Date.parse(winner.startsAt);
    const { endsAt } = getWeek(wonAt);
    const isLastHour = endsAt === new Date(wonAt + ROUND_MS).toISOString();
    if (isLastHour && tellWeek(endsAt)) return;
    const wins =
      week.find(({ countryCode }) => countryCode === winner.countryCode)?.wins ?? 0;
    tell({
      country,
      won: "won",
      description: [
        t("{n} point.|{n} points.", { n: winner.score }),
        wins > 0 && t("{n} hour won this week.|{n} hours won this week.", { n: wins }),
      ]
        .filter(Boolean)
        .join(" "),
    });
  }, [isLoading, t, week, winners]);
}
