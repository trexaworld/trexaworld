"use client";

import { createElement, useEffect, useRef } from "react";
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

function announce(
  t: Translate,
  country: CountryDefinition,
  won: "won" | "week",
  description: string,
) {
  const title =
    won === "week"
      ? t("{country} won the week", { country: country.name })
      : t("{country} won the hour", { country: country.name });
  toast(title, {
    icon: createElement(Flag, { country }),
    description,
    duration: won === "week" ? 15_000 : 9_000,
    action: {
      label: t("Post"),
      onClick: () =>
        postOnX(
          `${country.flag} ${title}.\n\n${t("A new war has started. Pick a side.")} @${X_HANDLE}`,
          warPath(country, won),
        ),
    },
  });
}

/** Announces who won, to everyone who was there at the bell. */
export function useWinnerNews(
  winners: readonly RoundWinner[],
  week: readonly WeekStanding[],
  lastWeek: WeekStanding | null,
  isLoading: boolean,
) {
  const t = useT();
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
      announce(
        t,
        champion,
        "week",
        `${hoursWon(t, lastWeek.wins)}. ${t("A new week has started.")}`,
      );
      return;
    }
    const wins =
      week.find(({ countryCode }) => countryCode === winner.countryCode)?.wins ?? 0;
    announce(
      t,
      country,
      "won",
      [
        t("{n} point.|{n} points.", { n: winner.score }),
        wins > 0 && t("{n} hour won this week.|{n} hours won this week.", { n: wins }),
      ]
        .filter(Boolean)
        .join(" "),
    );
  }, [isLoading, lastWeek, t, week, winners]);
}
