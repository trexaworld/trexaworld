import { memo, useSyncExternalStore } from "react";

import { getCountryByCode, originLabel } from "@/data/countries";
import type { AttackStream } from "@/lib/attackStream";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { Attack } from "@/lib/war";

const FADES = ["", "opacity-60", "opacity-30"] as const;

const zero = () => 0;

/** The last hits as they take off, newest on top. */
export const AttackTicker = memo(function AttackTicker({
  attacks,
  stream,
}: {
  attacks: readonly Attack[];
  stream: AttackStream;
}) {
  const shownNumber = useSyncExternalStore(
    stream.onShow,
    stream.getShownNumber,
    zero,
  );
  const shown = attacks.filter(({ number }) => number <= shownNumber);
  return (
    <ul aria-label="Latest attacks" className="w-full space-y-0.5">
      {shown.slice(0, FADES.length).map((attack, index) => {
        const from = getCountryByCode(attack.countryCode);
        const to = getCountryByCode(attack.targetCode);
        const origin = attack.originCode && getCountryByCode(attack.originCode);
        if (!from || !to) return null;
        return (
          <li
            key={attack.number}
            className={cn(
              "truncate text-[15px] leading-snug text-sub transition-opacity duration-300",
              index === 0 && "rise-in",
              FADES[index],
            )}
          >
            {from.flag} {attack.name ?? from.name}
            {origin ? ` (from ${origin.flag})` : ""} hit {to.flag}{" "}
            <span className="font-semibold text-ink">{to.name}</span>
          </li>
        );
      })}
    </ul>
  );
});

/** The same hits with everything there is to know about them. */
export const AttackList = memo(function AttackList({
  attacks,
}: {
  attacks: readonly Attack[];
}) {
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
            <li
              key={attack.number}
              className="cv-row flex items-center gap-3 px-4 py-2.5"
            >
              <span className="shrink-0 text-[24px] leading-none">
                {from.flag}
                <span className="px-1.5 text-[15px] text-sub">→</span>
                {to.flag}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-ink">
                  <span className="font-semibold">{attack.name ?? from.name}</span>{" "}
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
            </li>
          );
        })}
      </ol>
    </section>
  );
});
