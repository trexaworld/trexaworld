"use client";

import { memo, useState } from "react";

import { Flag } from "@/components/Flag";
import { OldNames } from "@/components/OldNames";
import { Sheet, SheetBody } from "@/components/Sheet";
import { getCountryByCode } from "@/data/countries";

export interface ShownPlayer {
  name: string;
  countryCode: string | null;
  /** Where they really are, when that is another country. */
  originCode?: string | null;
  /** Finds people whose nickname is shown with stars. */
  messageId?: string;
  isBot?: true;
}

/** Somebody else: their side, where they really are, what they were called. */
function PlayerSheetComponent({
  player,
  onClose,
}: {
  player: ShownPlayer | null;
  onClose: () => void;
}) {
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
              {shown.isBot ? "Bot. " : null}
              {country ? `Fights for ${country.name}` : "No side yet"}
            </p>
          </div>
        </div>
      }
    >
      <SheetBody className="space-y-2.5 pt-1 pb-6">
        {origin ? (
          <p className="rounded-[24px] bg-cell px-4 py-3.5 text-[15px] text-ink">
            <Flag country={origin} /> Really in {origin.name}
          </p>
        ) : null}
        {shown.isBot ? (
          <p className="rounded-[24px] bg-cell px-4 py-3.5 text-[15px] leading-snug text-ink">
            Not a person. Bots keep the map busy, but they never score and never win.
          </p>
        ) : (
          <OldNames key={query} url={`/api/chat/names?${query}`} />
        )}
      </SheetBody>
    </Sheet>
  );
}

export const PlayerSheet = memo(PlayerSheetComponent);
export default PlayerSheet;
