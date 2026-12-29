"use client";

import { useEffect, useState } from "react";

import type { OtherNames } from "@/lib/nicknameStore";

/** What else somebody was called. Remount it with a key to ask again. */
export function OldNames({ url, note }: { url: string; note?: string }) {
  const [names, setNames] = useState<OtherNames | "failed" | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch(url, { signal: stop.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        setNames((await response.json()) as OtherNames);
      })
      .catch(() => {
        if (!stop.signal.aborted) setNames("failed");
      });
    return () => stop.abort();
  }, [url]);
  const loaded = names && names !== "failed" ? names : null;

  return (
    <section aria-live="polite" className="rounded-[24px] bg-cell px-4 py-3.5">
      {loaded?.current ? (
        <p className="pb-2 text-[17px] text-ink">
          Now called <span className="font-semibold">{loaded.current}</span>
        </p>
      ) : null}
      <h3 className="text-[15px] font-semibold text-ink">Old nicknames</h3>
      {loaded && loaded.old.length > 0 ? (
        <>
          <ul className="flex flex-wrap gap-1.5 pt-2">
            {loaded.old.map((name) => (
              <li
                key={name}
                className="max-w-full truncate rounded-full bg-fill px-3 py-1.5 text-[15px] leading-tight text-ink"
              >
                {name}
              </li>
            ))}
          </ul>
          {note ? <p className="pt-2 text-[13px] text-sub">{note}</p> : null}
        </>
      ) : (
        <p className="pt-0.5 text-[15px] text-sub">
          {names === "failed"
            ? "Couldn't load them. Try again."
            : loaded
              ? "None so far"
              : "Looking"}
        </p>
      )}
    </section>
  );
}
