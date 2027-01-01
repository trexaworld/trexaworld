import {
  Fragment,
  memo,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import { useT } from "@/components/LanguageProvider";
import { AmmoIcon } from "@/components/AmmoIcon";
import { BrandLogo } from "@/components/BrandLogo";
import { Flag } from "@/components/Flag";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { getCountryByCode } from "@/data/countries";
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
  const t = useT();
  const won = winners.find(({ startsAt }) => startsAt === round);
  const country = won && getCountryByCode(won.countryCode);
  return (
    <li className="round-divider flex items-center gap-2.5 py-1 text-[13px] leading-snug font-semibold text-gold-text">
      <span aria-hidden="true" className="h-px flex-1 bg-gold-text/30" />
      {country ? (
        <span>
          {t.rich("{flag} {country} won this round", {
            flag: <Flag country={country} />,
            country: country.name,
          })}
        </span>
      ) : (
        t("Earlier round")
      )}
      <span aria-hidden="true" className="h-px flex-1 bg-gold-text/30" />
    </li>
  );
}

function playerOf({
  name,
  countryCode,
  originCode,
}: Attack): ShownPlayer | null {
  return name ? { name, countryCode, originCode } : null;
}

/** Next to whoever attacks more often for holding the coin. */
function HolderMark() {
  const t = useT();
  return (
    <span
      role="img"
      aria-label={t("Holds the coin")}
      title={t("Holds the coin, attacks every 30 seconds")}
    >
      {" "}
      <BrandLogo size={14} className="inline-block align-[-2px]" />
    </span>
  );
}

/** With what, when it was more than a rocket. */
function Thrown({ attack: { ammo } }: { attack: Attack }) {
  return ammo && ammo !== "rocket" ? (
    <>
      {" "}
      <AmmoIcon ammo={ammo} />
    </>
  ) : null;
}

/** Who hit whom, on one line. */
export function AttackLine({ attack }: { attack: Attack }) {
  const t = useT();
  const from = getCountryByCode(attack.countryCode);
  const to = getCountryByCode(attack.targetCode);
  const origin = attack.originCode && getCountryByCode(attack.originCode);
  if (!from || !to) return null;
  return (
    <>
      <span className="flex min-w-0 gap-1">
        <span className="shrink-0">
          <Flag country={from} />
        </span>
        {/* A long name gives way first, so the country that was hit stays in sight. */}
        <span className="min-w-0 shrink-3 truncate">
          {attack.name ?? from.name}
        </span>
        <span className="min-w-0 truncate">
          {attack.isHolder ? (
            <>
              <HolderMark />{" "}
            </>
          ) : null}
          {origin ? (
            <>({t.rich("from {flag}", { flag: <Flag country={origin} /> })}) </>
          ) : null}
          {t.rich("hit {flag} {country}", {
            flag: <Flag country={to} />,
            country: <span className="font-semibold text-ink">{to.name}</span>,
          })}
          <Thrown attack={attack} />
        </span>
      </span>
      <span className="shrink-0 tabular-nums">
        {formatRelativeTime(t, attack.at)}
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
  const t = useT();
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
      aria-label={t("Latest attacks")}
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
            {isNewRound ? (
              <RoundDivider round={round} winners={winners} />
            ) : null}
            <li className="rise-in">
              <button
                type="button"
                disabled={!attack.name}
                // The attack button comes after these: a keyboard should not have to pass them all.
                tabIndex={index < 3 ? undefined : -1}
                onClick={() => onShowPlayer(playerOf(attack))}
                className="press flex w-full justify-between gap-2 text-start text-[14px] leading-snug text-sub"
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
  const t = useT();
  useFreshTimes();
  if (attacks.length === 0) return null;
  return (
    <section className="mt-5">
      <h3 className="flex items-center gap-1.5 px-4 pb-1.5 text-[13px] text-sub">
        <span
          aria-hidden="true"
          className="live-dot h-2 w-2 rounded-full bg-live"
        />
        {t("Live attacks")}
      </h3>
      <ol className="group-list">
        {attacks.map((attack) => {
          const from = getCountryByCode(attack.countryCode);
          const to = getCountryByCode(attack.targetCode);
          const origin =
            attack.originCode && getCountryByCode(attack.originCode);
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
                  <span className="inline-block px-1.5 text-[15px] text-sub rtl:-scale-x-100">
                    →
                  </span>
                  <Flag country={to} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug [overflow-wrap:anywhere] text-ink">
                    <span className="font-semibold">
                      {attack.name ?? from.name}
                    </span>
                    {attack.isHolder ? <HolderMark /> : null}{" "}
                    {t("hit {country}", { country: to.name })}
                    <Thrown attack={attack} />
                  </span>
                  {origin ? (
                    <span className="block text-[13px] leading-snug text-pretty text-sub">
                      {t("For {country}, connected from {origin}", {
                        country: from.name,
                        origin: `${origin.flag} ${origin.name}`,
                      })}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-[13px] text-sub tabular-nums">
                  {formatRelativeTime(t, attack.at)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
});
