"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search } from "lucide-react";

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
  scoresByCode,
  onSelectCountry,
}: {
  open: boolean;
  onClose: () => void;
  scoresByCode: Readonly<Record<string, number>>;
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
    return INDEX.filter((entry) => entry.text.includes(clean))
      .sort(
        (a, b) =>
          Number(b.text.startsWith(clean)) - Number(a.text.startsWith(clean)),
      )
      .map((entry) => entry.country);
  }, [query]);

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
        <>
          <h2 className="text-[28px] leading-tight font-bold tracking-[-0.022em] text-ink">
            Where are you?
          </h2>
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
        </>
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
                  <span className="text-[28px] leading-none">{country.flag}</span>
                  <span className="min-w-0 flex-1 truncate text-[17px] text-ink">
                    {country.name}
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
