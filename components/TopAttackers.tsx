"use client";

import { useEffect, useState } from "react";

import { useT } from "@/components/LanguageProvider";
import type { TopAttacker } from "@/lib/voteStore";

/** One line of names. Remount it with a key to ask again. */
export function TopAttackers({ countryCode }: { countryCode: string }) {
  const t = useT();
  const [top, setTop] = useState<TopAttacker[] | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/war/top?country=${countryCode}`, { signal: stop.signal })
      .then(async (response) =>
        setTop(response.ok ? ((await response.json()) as { top: TopAttacker[] }).top : []),
      )
      .catch(() => {
        if (!stop.signal.aborted) setTop([]);
      });
    return () => stop.abort();
  }, [countryCode]);

  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-sub">{t("Top attackers")}</dt>
      <dd className="line-clamp-2 min-w-0 text-right font-semibold [overflow-wrap:anywhere] text-ink">
        {/* The line is there from the start, so nothing moves under a finger. */}
        {top?.length
          ? top.map(({ name, attacks }) => `${name} ${attacks}`).join(", ")
          : top
            ? "–"
            : "…"}
      </dd>
    </div>
  );
}
