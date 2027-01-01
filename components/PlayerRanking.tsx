"use client";

import { useEffect, useState } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { getCountryByCode } from "@/data/countries";
import { cn } from "@/lib/utils";
import type { PlayerStandings } from "@/lib/voteStore";

const PLACES = [
  "bg-linear-to-b from-[#ffd76a] to-[#e39a12] text-black/65",
  "bg-linear-to-b from-[#c9d0d8] to-[#8b949e] text-black/65",
  "bg-linear-to-b from-[#e8a06a] to-[#a8602c] text-black/65",
];

/** The visitor's own place, however far down, and who to catch next. */
function OwnPlace({ standings, nickname }: { standings: PlayerStandings; nickname: string }) {
  const t = useT();
  const everyone = [
    ...standings.players.map(({ name, attacks }) => [name, attacks] as const),
    // An answer cached before a release may lack them.
    ...(standings.others ?? []),
  ];
  const place = everyone.findIndex(([name]) => name === nickname);
  if (place < 0) return null;
  const [, attacks] = everyone[place];
  const rival = everyone[place - 1];
  return (
    <div
      className={cn(
        "own-place mb-5 flex items-center gap-3 rounded-[18px] px-4 py-3",
        rival ? "bg-ink text-page" : "bg-gold text-black",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-tight font-semibold opacity-70">
          {t("You")} · {t("Rank #{rank}", { rank: String(place + 1) })}
        </span>
        <span className="mt-0.5 block text-[16px] leading-tight font-bold text-pretty wrap-anywhere">
          {rival
            ? t("{n} more attack to pass {name}|{n} more attacks to pass {name}", {
                n: rival[1] - attacks + 1,
                name: rival[0],
              })
            : t("Winning now")}
        </span>
      </span>
      <span className="shrink-0 text-end board text-[32px] leading-none">
        {attacks}
        <span className="mt-0.5 block font-sans text-[13px] leading-none font-normal normal-case opacity-70">
          {t("attack|attacks", { n: attacks })}
        </span>
      </span>
    </div>
  );
}

/** The busiest players of the last day. */
export function PlayerRanking({
  nickname,
  onShowPlayer,
}: {
  nickname: string | null;
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  const t = useT();
  const [standings, setStandings] = useState<PlayerStandings | null>(null);
  const players = standings?.players;
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/war/players", { signal: stop.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        setStandings((await response.json()) as PlayerStandings);
      })
      .catch(() => {
        if (!stop.signal.aborted) setHasFailed(true);
      });
    return () => stop.abort();
  }, []);

  if (!standings || !players?.length) {
    return (
      <p className="px-6 py-12 text-center text-[15px] text-sub">
        {hasFailed
          ? t("Try again in a moment.")
          : players
            ? t("Nobody attacked today. Be the first.")
            : t("Loading the war")}
      </p>
    );
  }
  const most = players[0]?.attacks ?? 1;
  return (
    <>
      {nickname ? <OwnPlace standings={standings} nickname={nickname} /> : null}
      <ol className="group-list">
        {players.map(({ name, countryCode, originCode, attacks }, index) => {
          const country = getCountryByCode(countryCode);
          const isOwn = name === nickname;
          return (
            <li key={name} className={cn("cv-row", isOwn && "bg-ink/6")}>
              <button
                type="button"
                onClick={() => onShowPlayer({ name, countryCode, originCode })}
                className="row"
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px] leading-none font-bold tabular-nums",
                    PLACES[index] ?? "text-sub",
                  )}
                >
                  {index + 1}
                </span>
                <span className="text-2xl leading-none"><Flag country={country} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] leading-snug text-ink">
                    {name}
                    {isOwn ? <span className="text-ink"> · {t("You")}</span> : null}
                  </span>
                  <span className="mt-1 mb-0.5 block h-1 overflow-hidden rounded-full bg-fill">
                    <span
                      className="block h-full w-full origin-left rtl:origin-right rounded-full bg-ink/70"
                      style={{ transform: `scaleX(${attacks / most})` }}
                    />
                  </span>
                </span>
                <span className="w-14 shrink-0 text-end text-ink board text-[28px] leading-none">
                  {attacks}
                  <span className="mt-0.5 block font-sans text-[13px] leading-none font-normal normal-case text-sub">
                    {t("attack|attacks", { n: attacks })}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
