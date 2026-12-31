"use client";

import { useEffect, useState } from "react";

import type { OtherNames } from "@/lib/nicknameStore";
import { useT } from "@/components/LanguageProvider";

/** What else somebody was called. Remount it with a key to ask again. */
export function OldNames({ url, note }: { url: string; note?: string }) {
  const t = useT();
  const [names, setNames] = useState<OtherNames | "failed" | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch(url, { signal: stop.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const names = (await response.json()) as OtherNames;
        if (!Array.isArray(names.old)) throw new Error("No names");
        setNames(names);
      })
      .catch(() => {
        if (!stop.signal.aborted) setNames("failed");
      });
    return () => stop.abort();
  }, [url]);
  const loaded = names && names !== "failed" ? names : null;

  return (
    <section aria-live="polite" className="rounded-[18px] bg-cell px-4 py-3.5">
      {loaded?.current ? (
        <p className="pb-2 text-[17px] text-ink">
          {t.rich("Now called {name}", {
            name: <span className="font-semibold">{loaded.current}</span>,
          })}
        </p>
      ) : null}
      <h3 className="text-[15px] font-semibold text-ink">{t("Old nicknames")}</h3>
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
            ? t("Couldn't load them. Try again.")
            : loaded
              ? t("None so far")
              : t("Looking")}
        </p>
      )}
    </section>
  );
}
