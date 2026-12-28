"use client";

import { createElement, useEffect, useRef } from "react";
import { toast } from "sonner";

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
import { formatCompactNumber } from "@/lib/utils";
import { warPath } from "@/lib/warLink";

function announce(
  country: CountryDefinition,
  won: "won" | "week",
  description: string,
) {
  const title = `${country.flag} ${country.name} won the ${won === "week" ? "week" : "hour"}`;
  toast(`${country.name} won the ${won === "week" ? "week" : "hour"}`, {
    icon: createElement(Flag, { country }),
    description,
    duration: won === "week" ? 15_000 : 9_000,
    action: {
      label: "Post",
      onClick: () =>
        postOnX(
          `${title}.\n\nA new war has started. Pick a side. @${X_HANDLE}`,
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
      announce(champion, "week", `${hoursWon(lastWeek.wins)}. A new week has started.`);
      return;
    }
    const wins =
      week.find(({ countryCode }) => countryCode === winner.countryCode)?.wins ?? 0;
    announce(
      country,
      "won",
      `${formatCompactNumber(winner.score)} points.${wins > 0 ? ` ${hoursWon(wins)} this week.` : ""}`,
    );
  }, [isLoading, lastWeek, week, winners]);
}
