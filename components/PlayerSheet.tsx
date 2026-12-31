"use client";

import { memo, useEffect, useState } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { OldNames } from "@/components/OldNames";
import { Sheet, SheetBody } from "@/components/Sheet";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { TopPlayer } from "@/lib/voteStore";

export interface ShownPlayer {
  name: string;
  countryCode: string | null;
  /** Where they really are, when that is another country. */
  originCode?: string | null;
  /** Finds people whose nickname is shown with stars. */
  messageId?: string;
}

/** How busy they were in the last day, when that is worth a line. */
function DayRow({ name }: { name: string }) {
  const t = useT();
  const [found, setFound] = useState<{ place: number; attacks: number } | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/war/players", { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { players: TopPlayer[] } | null) => {
        const index = data?.players.findIndex((player) => player.name === name) ?? -1;
        const player = data?.players[index];
        if (player) setFound({ place: index + 1, attacks: player.attacks });
      })
      .catch(() => undefined);
    return () => stop.abort();
  }, [name]);
  if (!found) return null;
  return (
    <p className="rise-in flex items-center justify-between gap-3 rounded-[24px] bg-cell px-4 py-3.5 text-[15px] text-sub tabular-nums">
      <span>
        <span className="font-semibold text-ink">
          {t("{n} attack|{n} attacks", { n: found.attacks })}
        </span>{" "}
        · {t("last 24 hours")}
      </span>
      <span className="font-semibold text-accent-text">
        {t("Rank #{rank}", { rank: String(found.place) })}
      </span>
    </p>
  );
}

/** Somebody else: their side, where they really are, what they were called. */
function PlayerSheetComponent({
  player,
  canAim,
  onAim,
  onClose,
}: {
  player: ShownPlayer | null;
  /** Whether this visitor may attack a country. */
  canAim: (country: CountryDefinition) => boolean;
  onAim: (country: CountryDefinition) => void;
  onClose: () => void;
}) {
  const t = useT();
  // Keep showing them while the sheet slides away.
  const [shown, setShown] = useState(player);
  if (player && player !== shown) setShown(player);
  if (!shown) return null;
  const country = getCountryByCode(shown.countryCode ?? "");
  const origin = getCountryByCode(shown.originCode ?? "");
  const query = shown.messageId
    ? `id=${shown.messageId}`
    : `name=${encodeURIComponent(shown.name)}`;

  return (
    <Sheet
      open={player !== null}
      onClose={onClose}
      label={shown.name}
      header={
        <div className="flex items-center gap-3.5">
          <span className="text-[46px] leading-none">
            <Flag country={country} isLarge />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[24px] leading-tight font-bold tracking-[-0.022em] text-ink">
              {shown.name}
            </h2>
            <p className="truncate text-[15px] text-sub">
              {country ? t("Fights for {country}", { country: country.name }) : t("No side yet")}
            </p>
          </div>
        </div>
      }
    >
      <SheetBody className="space-y-2.5 pt-1 pb-6">
        {origin ? (
          <p className="rounded-[24px] bg-cell px-4 py-3.5 text-[15px] text-ink">
            <Flag country={origin} /> {t("Really in {country}", { country: origin.name })}
          </p>
        ) : null}
        <DayRow key={shown.name} name={shown.name} />
        <OldNames key={query} url={`/api/chat/names?${query}`} />
        {country && canAim(country) ? (
          <button
            type="button"
            onClick={() => onAim(country)}
            className="press attack-button flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[17px] font-bold text-white"
          >
            <span className="truncate">
              {t.rich("Take aim at {flag} {country}", {
                flag: <Flag country={country} />,
                country: country.name,
              })}
            </span>
          </button>
        ) : null}
      </SheetBody>
    </Sheet>
  );
}

export const PlayerSheet = memo(PlayerSheetComponent);
export default PlayerSheet;
