"use client";

import { memo } from "react";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { COMPLAINT_SAVES_SECONDS } from "@/lib/complaints";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import { ATTACK_POINTS, HIT_POINTS } from "@/lib/war";

/** In the words of the buttons themselves, so each one is easy to find. */
const STEPS = [
  { what: "Pick your country", how: "Press “You fight for”." },
  {
    what: "Pick who to attack",
    how: "Press the arrow on the Attack button, or any country on the globe.",
  },
  {
    what: "Press Attack",
    how: `+${ATTACK_POINTS} points for you, \u2212${HIT_POINTS} for them.`,
  },
  {
    what: "Wait one minute",
    how: `Then attack again. Complain and it is ${COMPLAINT_SAVES_SECONDS} seconds shorter.`,
  },
  {
    what: "Win the hour",
    how: "The most points wins, then everyone starts from zero. The most hours won takes the week.",
  },
] as const;

const NOTES = [
  { what: "Colors", how: "Red countries attack. Gray ones only get hit." },
  { what: "Complaints", how: `No points, but a ranking of their own and ${COMPLAINT_SAVES_SECONDS} seconds off your wait.` },
  {
    what: "Holders",
    how: `Hold $${HOLDER_MIN_USD} of the coin and attack every ${HOLDER_COOLDOWN_SECONDS} seconds. Set it up under Coin.`,
  },
  { what: "Chat", how: "Talk to everyone. Swearing gets starred out." },
  { what: "Nickname", how: "One per internet connection. Change it under the Attack button." },
] as const;

function AboutDrawerComponent({
  open,
  instant,
  onClose,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label="About"
      header={
        <SheetTitle title="How to play" subtitle="One attack a minute. That's it." />
      }
    >
      <SheetBody isTab>
        <ol className="group-list">
          {STEPS.map(({ what, how }, index) => (
            <li key={what} className="flex items-center gap-3.5 px-4 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[15px] font-bold text-white tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-snug font-semibold text-ink">
                  {what}
                </span>
                <span className="block text-[15px] leading-snug text-pretty text-sub">
                  {how}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <h3 className="px-4 pt-6 pb-2 text-[20px] font-bold tracking-[-0.02em] text-ink">
          Good to know
        </h3>
        <dl className="divide-y divide-line overflow-hidden rounded-[24px] bg-cell">
          {NOTES.map(({ what, how }) => (
            <div key={what} className="px-4 py-2.5">
              <dt className="text-[17px] leading-snug font-semibold text-ink">{what}</dt>
              <dd className="text-[15px] leading-snug text-pretty text-sub">{how}</dd>
            </div>
          ))}
        </dl>
        <p className="px-4 pt-2.5 text-[13px] text-sub">Misanthropic is a parody.</p>
      </SheetBody>
    </Sheet>
  );
}

export const AboutDrawer = memo(AboutDrawerComponent);
export default AboutDrawer;
