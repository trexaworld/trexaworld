"use client";

import { memo, useEffect, useState } from "react";

import { realNow } from "@/lib/clock";
import { LAST_CALL_MS } from "@/lib/rounds";
import { cn, formatCooldown } from "@/lib/utils";

const deviceNow = () => Date.now();

function remaining(endsAt: string | null, now: () => number): number {
  const endsMs = endsAt ? Date.parse(endsAt) : NaN;
  return Number.isFinite(endsMs) ? Math.max(0, endsMs - now()) : 0;
}

/** Ticks locally so the wait does not re-render the map every second. */
export const CooldownText = memo(function CooldownText({
  endsAt,
  urgentMs = 0,
  now = deviceNow,
  className,
}: {
  endsAt: string | null;
  /** Below this it lights up, because it is almost over. */
  urgentMs?: number;
  /** Waits are kept in the time of the device, hours in the real one. */
  now?: () => number;
  className?: string;
}) {
  const [leftMs, setLeftMs] = useState(() => remaining(endsAt, now));

  useEffect(() => {
    const update = () => setLeftMs(remaining(endsAt, now));
    update();
    if (!endsAt) return;
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [endsAt, now]);

  return (
    <span
      className={cn(
        className,
        leftMs > 0 && leftMs <= urgentMs && "font-semibold text-accent-text",
      )}
    >
      {formatCooldown(leftMs)}
    </span>
  );
});

/** What is left of the hour. Dashes until that is known, never a made up 00:00. */
export function RoundClock({ endsAt }: { endsAt: string | null }) {
  if (!endsAt) return <span aria-hidden="true" className="text-sub">--:--</span>;
  return <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} now={realNow} />;
}
