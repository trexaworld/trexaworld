"use client";

import { readCareer } from "@/lib/career";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { getCountryByCode } from "@/data/countries";
import type { Translate } from "@/lib/languages/translate";
import { NEW_YEAR } from "@/lib/newYear";

const KEY = "ms_new_year_hint_v1";

/** Says what the fireworks are for: once per phone, and whenever more join. */
export function useNewYearNews(
  t: Translate,
  codes: string,
  homeCode: string | null,
  canShow: boolean,
) {
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (!canShow || !codes) return;
    const before = seen.current;
    seen.current = codes;
    const all = codes.split(" ");
    const joined = before === null ? [] : all.filter((code) => !before.includes(code));
    let isFirst = false;
    if (before === null) {
      try {
        isFirst = window.localStorage.getItem(KEY) !== String(NEW_YEAR);
        window.localStorage.setItem(KEY, String(NEW_YEAR));
      } catch {
        // Private mode: only the ones that join from now on.
      }
    }
    if (!isFirst && joined.length === 0) return;
    // Somebody new has enough to read; the offer after their first attack comes first.
    if (isFirst && readCareer().attacks === 0) return;
    // Only a few fit: their own country is never the one left out.
    joined.sort((a, b) => Number(b === homeCode) - Number(a === homeCode));
    const flags = joined.slice(0, 8).map((code) => getCountryByCode(code)?.flag ?? "");
    const timer = window.setTimeout(
      () =>
        toast(
          joined.length > 0
            ? t("Just in {year}: {flags}", { year: String(NEW_YEAR), flags: flags.join(" ") })
            : t("{n} country is already in {year}|{n} countries are already in {year}", {
                n: all.length,
                year: String(NEW_YEAR),
              }),
          { icon: "🎆", description: t("The fireworks show where."), duration: 7_000 },
        ),
      isFirst ? 5_000 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [canShow, codes, homeCode, t]);
}
