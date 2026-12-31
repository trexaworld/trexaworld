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

/** Tells who won, to everyone who was there at the bell. */
export function useWinnerNews(
  winners: readonly RoundWinner[],
  week: readonly WeekStanding[],
  lastWeek: WeekStanding | null,
  isLoading: boolean,
  onVictory: (victory: Victory) => void,
) {
  const t = useT();
  const tell = useEffectEvent(onVictory);
  const lastRoundRef = useRef<string | null>(null);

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
    const isLastHour = getWeek(wonAt).endsAt === new Date(wonAt + ROUND_MS).toISOString();
    const champion =
      isLastHour && lastWeek ? getCountryByCode(lastWeek.countryCode) : undefined;
    if (champion && lastWeek) {
      tell({
        country: champion,
        won: "week",
        description: `${hoursWon(t, lastWeek.wins)}. ${t("A new week has started.")}`,
      });
      return;
    }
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
  }, [isLoading, lastWeek, t, week, winners]);
}
