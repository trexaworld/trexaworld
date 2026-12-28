"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search } from "lucide-react";

import { Flag } from "@/components/Flag";
import { Sheet, SheetBody } from "@/components/Sheet";
import { COUNTRIES, type CountryDefinition } from "@/data/countries";
import { foldText, formatCompactNumber } from "@/lib/utils";

const INDEX = COUNTRIES.map((country) => ({
  country,
  text: foldText(`${country.name} ${country.code}`),
})).sort((a, b) => a.country.name.localeCompare(b.country.name, "en"));

function CountrySearchModalComponent({
  open,
  onClose,
  title,
  scoresByCode,
  withoutCodes,
  hereCode,
  onSelectCountry,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  scoresByCode: Readonly<Record<string, number>>;
  /** Countries that cannot be chosen right now. */
  withoutCodes: readonly string[];
  /** Where the visitor is connected from; first in the list, one tap away. */
  hereCode: string | null;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  // With a keyboard, start typing right away; on touch, show the list first.
  useEffect(() => {
    if (open && window.matchMedia("(hover: hover)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  const results = useMemo(() => {
    const clean = foldText(query.trim());
    return INDEX.filter(
      ({ country, text }) =>
        text.includes(clean) && !withoutCodes.includes(country.code),
    )
      .sort(
        (a, b) =>
          Number(b.text.startsWith(clean)) - Number(a.text.startsWith(clean)) ||
          Number(b.country.code === hereCode) - Number(a.country.code === hereCode),
      )
      .map((entry) => entry.country);
  }, [hereCode, query, withoutCodes]);

  const choose = (country: CountryDefinition) => {
    inputRef.current?.blur();
    onSelectCountry(country);
    setQuery("");
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Choose a country"
      className="h-[calc(100dvh-env(safe-area-inset-top)-1rem)] lg:h-auto"
      header={
          <h2 className="pt-1.5 text-[28px] leading-tight font-bold tracking-[-0.022em] text-ink">
            {title}
          </h2>
      }
      toolbar={
          <label className="mt-3 flex h-11 items-center gap-2 rounded-full bg-fill px-3.5">
            <Search className="h-[18px] w-[18px] shrink-0 text-sub" strokeWidth={2.2} />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && results[0]) choose(results[0]);
              }}
              placeholder="Search"
              aria-label="Search countries"
              autoComplete="off"
              enterKeyHint="go"
              className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-sub"
            />
          </label>
      }
    >
      <SheetBody>
        {results.length === 0 ? (
          <p className="px-6 py-12 text-center text-[15px] text-sub">
            No country called “{query}”. Yet.
          </p>
        ) : (
          <ul className="group-list">
            {results.map((country) => (
              <li key={country.code} className="cv-row">
                <button
                  type="button"
                  onClick={() => choose(country)}
                  className="row"
                >
                  <span className="text-[28px] leading-none"><Flag country={country} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] text-ink">
                      {country.name}
                    </span>
                    {country.code === hereCode ? (
                      <span className="block text-[13px] leading-snug text-accent-text">
                        You are here
                      </span>
                    ) : null}
                  </span>
                  {scoresByCode[country.code] ? (
                    <span className="text-[17px] text-sub tabular-nums">
                      {formatCompactNumber(scoresByCode[country.code] ?? 0)}
                    </span>
                  ) : null}
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-sub opacity-50"
                    strokeWidth={2.6}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </SheetBody>
    </Sheet>
  );
}

export const CountrySearchModal = memo(CountrySearchModalComponent);
export default CountrySearchModal;
