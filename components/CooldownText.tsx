"use client";

import { memo, useEffect, useState } from "react";

import { formatCooldownHMS } from "@/lib/utils";

function labelFor(endsAt: string | null): string {
  if (!endsAt) return "00:00:00";
  const endsMs = Date.parse(endsAt);
  if (!Number.isFinite(endsMs)) return "00:00:00";
  return formatCooldownHMS(endsMs - Date.now());
}

/** Ticks locally so a 4-hour cooldown does not re-render the map every second. */
export const CooldownText = memo(function CooldownText({
  endsAt,
  className,
}: {
  endsAt: string | null;
  className?: string;
}) {
  const [label, setLabel] = useState(() => labelFor(endsAt));

  useEffect(() => {
    const update = () => setLabel(labelFor(endsAt));
    update();
    if (!endsAt) return;
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  return <span className={className}>{label}</span>;
});
