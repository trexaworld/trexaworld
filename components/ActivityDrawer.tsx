"use client";

import { memo } from "react";

import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { formatComplaintNumber, getComplaintReason } from "@/lib/complaints";
import { formatRelativeTime } from "@/lib/utils";
import type { VoteEvent } from "@/lib/voteStore";

const ActivityRow = memo(function ActivityRow({
  event,
  onSelectCountry,
}: {
  event: VoteEvent;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const country = getCountryByCode(event.countryCode);
  if (!country) return null;
  const reason = getComplaintReason(event.reason);

  return (
    <li className="cv-row">
      <button
        type="button"
        onClick={() => onSelectCountry(country)}
        className="row"
      >
        <span className="text-[28px] leading-none">{country.flag}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] leading-snug text-ink">
            {event.name ? `${event.name}, ${country.name}` : country.name}
          </span>
          <span className="block truncate text-[15px] leading-snug text-sub">
            {event.note
              ? `✍️ “${event.note}”`
              : reason
                ? `${reason.emoji} ${reason.label}`
                : "Filed a complaint"}
          </span>
        </span>
        <span className="shrink-0 text-right text-[13px] text-sub tabular-nums">
          {event.number ? (
            <span className="block font-medium text-ink">
              {formatComplaintNumber(event.number)}
            </span>
          ) : null}
          {formatRelativeTime(event.votedAt)}
        </span>
      </button>
    </li>
  );
});

function ActivityDrawerComponent({
  open,
  instant,
  onClose,
  events,
  onSelectCountry,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  events: readonly VoteEvent[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label="Live complaints"
      header={<SheetTitle title="Live" subtitle="Ignored in real time" />}
    >
      <SheetBody isTab>
        {events.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
              Nobody has complained yet
            </p>
            <p className="mt-1 text-[15px] text-sub">
              Suspicious. Tap your country and fix that.
            </p>
          </div>
        ) : (
          <ul className="group-list">
            {events.map((event) => (
              <ActivityRow
                key={event.id}
                event={event}
                onSelectCountry={onSelectCountry}
              />
            ))}
          </ul>
        )}
      </SheetBody>
    </Sheet>
  );
}

export const ActivityDrawer = memo(ActivityDrawerComponent);
export default ActivityDrawer;
