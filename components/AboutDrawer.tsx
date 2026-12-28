"use client";

import { memo } from "react";
import {
  CalendarDays,
  Crown,
  Megaphone,
  ShieldAlert,
  Swords,
  Timer,
} from "lucide-react";

import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";

/** The whole game, one short line each. */
const RULES = [
  { icon: Swords, what: "Attack a country", result: "+2 points" },
  { icon: ShieldAlert, what: "Get hit", result: "\u22121 point" },
  { icon: Timer, what: "Attack again", result: "every minute" },
  { icon: Crown, what: "Most points", result: "wins the hour" },
  { icon: CalendarDays, what: "Most hours won", result: "wins the week" },
  { icon: Megaphone, what: "Complaints", result: "just for venting" },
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
        <SheetTitle title="About" subtitle="Pick a country. Fight for it." />
      }
    >
      <SheetBody isTab>
        <ul className="group-list">
          {RULES.map(({ icon: Icon, what, result }) => (
            <li
              key={what}
              className="flex min-h-[56px] items-center gap-3.5 px-4 text-[17px]"
            >
              <Icon className="h-[22px] w-[30px] shrink-0 text-accent-text" strokeWidth={2} />
              <span className="flex-1 text-ink">{what}</span>
              <span className="text-[15px] font-semibold text-ink tabular-nums">
                {result}
              </span>
            </li>
          ))}
        </ul>
        <p className="px-4 pt-2.5 text-[13px] text-sub">This is a parody.</p>
      </SheetBody>
    </Sheet>
  );
}

export const AboutDrawer = memo(AboutDrawerComponent);
export default AboutDrawer;
