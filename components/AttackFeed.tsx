import { Fragment, memo, useEffect, useState, useSyncExternalStore } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { Flag } from "@/components/Flag";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { getCountryByCode, originLabel } from "@/data/countries";
import type { AttackStream } from "@/lib/attackStream";
import { getRound, type RoundWinner } from "@/lib/rounds";
import { formatRelativeTime } from "@/lib/utils";
import type { Attack } from "@/lib/war";

const zero = () => 0;
const TIMES_REFRESH_MS = 15_000;

/** Keeps "now" and "2m" true while nobody attacks. */
function useFreshTimes() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(
      () => setTick((tick) => tick + 1),
      TIMES_REFRESH_MS,
    );
    return () => window.clearInterval(timer);
  }, []);
}

function RoundDivider({
  round,
  winners,
}: {
  round: string;
  winners: readonly RoundWinner[];
}) {
  const won = winners.find(({ startsAt }) => startsAt === round);
  const country = won && getCountryByCode(won.countryCode);
  return (
    <li className="flex items-center gap-2.5 py-1 text-[13px] leading-snug font-semibold text-accent-text">
      <span aria-hidden="true" className="h-px flex-1 bg-accent/30" />
      {country ? (
        <span>
          <Flag country={country} /> {country.name} won this round
        </span>
      ) : (
        "Earlier round"
      )}
      <span aria-hidden="true" className="h-px flex-1 bg-accent/30" />
    </li>
  );
}

function playerOf({ name, countryCode, originCode }: Attack): ShownPlayer | null {
  return name ? { name, countryCode, originCode } : null;
}

/** Next to whoever attacks more often for holding the coin. */
function HolderMark() {
  return (
    <span role="img" aria-label="Holds the coin" title="Holds the coin, attacks every 30 seconds">
      {" "}
      <BrandLogo size={14} className="inline-block align-[-2px]" />
    </span>
  );
}

/** Who hit whom, on one line. */
export function AttackLine({ attack }: { attack: Attack }) {
  const from = getCountryByCode(attack.countryCode);
  const to = getCountryByCode(attack.targetCode);
  const origin = attack.originCode && getCountryByCode(attack.originCode);
  if (!from || !to) return null;
  return (
    <>
      <span className="min-w-0 truncate">
        <Flag country={from} /> {attack.name ?? from.name}
        {attack.isHolder ? <HolderMark /> : null}
        {origin ? (
          <>
            {" "}
            (from <Flag country={origin} />)
          </>
        ) : null}{" "}
        hit <Flag country={to} />{" "}
        <span className="font-semibold text-ink">{to.name}</span>
      </span>
      <span className="shrink-0 tabular-nums">
        {formatRelativeTime(attack.at)}
      </span>
    </>
  );
}

/** The last hits as they take off, newest on top; scroll for the earlier ones. */
export const AttackTicker = memo(function AttackTicker({
  attacks,
  winners,
  roundEndsAt,
  stream,
  onShowPlayer,
}: {
  attacks: readonly Attack[];
  winners: readonly RoundWinner[];
  roundEndsAt: string | null;
  stream: AttackStream;
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  useFreshTimes();
  const shownNumber = useSyncExternalStore(
    stream.onShow,
    stream.getShownNumber,
    zero,
  );
  const shown = attacks.filter(({ number }) => number <= shownNumber);
  const roundOf = (at: string) => getRound(Date.parse(at)).startsAt;
  const currentRound = roundEndsAt
    ? getRound(Date.parse(roundEndsAt) - 1).startsAt
    : null;
  return (
    <ul
      aria-label="Latest attacks"
      tabIndex={0}
      className="attack-ticker pointer-events-auto h-full w-full space-y-1 overflow-y-auto overscroll-contain"
    >
      {shown.map((attack, index) => {
        // Points start over every hour, so older attacks sit under their winner.
        const round = roundOf(attack.at);
        const previous = shown[index - 1];
        const isNewRound =
          round !== (previous ? roundOf(previous.at) : (currentRound ?? round));
        return (
          <Fragment key={attack.number}>
          {isNewRound ? <RoundDivider round={round} winners={winners} /> : null}
          <li
            className="rise-in"
          >
            <button
              type="button"
              disabled={!attack.name}
              onClick={() => onShowPlayer(playerOf(attack))}
              className="press flex w-full justify-between gap-2 text-left text-[14px] leading-snug text-sub"
            >
              <AttackLine attack={attack} />
            </button>
          </li>
          </Fragment>
        );
      })}
    </ul>
  );
});

/** The same hits with everything there is to know about them. */
export const AttackList = memo(function AttackList({
  attacks,
  onShowPlayer,
}: {
  attacks: readonly Attack[];
  onShowPlayer: (player: ShownPlayer | null) => void;
}) {
  useFreshTimes();
  if (attacks.length === 0) return null;
  return (
    <section className="mt-5">
      <h3 className="flex items-center gap-1.5 px-4 pb-1.5 text-[13px] text-sub">
        <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-live" />
        Live attacks
      </h3>
      <ol className="group-list">
        {attacks.map((attack) => {
          const from = getCountryByCode(attack.countryCode);
          const to = getCountryByCode(attack.targetCode);
          const origin = originLabel(attack.originCode);
          if (!from || !to) return null;
          return (
            <li key={attack.number} className="cv-row">
              <button
                type="button"
                disabled={!attack.name}
                onClick={() => onShowPlayer(playerOf(attack))}
                className="row"
              >
              <span className="shrink-0 text-[24px] leading-none">
                <Flag country={from} />
                <span className="px-1.5 text-[15px] text-sub">→</span>
                <Flag country={to} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-ink">
                  <span className="font-semibold">{attack.name ?? from.name}</span>
                  {attack.isHolder ? <HolderMark /> : null}
                  {" "}
                  hit {to.name}
                </span>
                {origin ? (
                  <span className="block text-[13px] leading-snug text-pretty text-sub">
                    For {from.name}, {origin}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-[13px] text-sub tabular-nums">
                {formatRelativeTime(attack.at)}
              </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
});
