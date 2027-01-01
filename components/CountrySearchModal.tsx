"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { Sheet, SheetBody } from "@/components/Sheet";
import { COUNTRIES, getCountryByIso2, otherNames, type CountryDefinition } from "@/data/countries";
import { foldText } from "@/lib/utils";

const LEADERS_SHOWN = 5;
const indexIn = (language: string) =>
  COUNTRIES.map((country) => ({
    country,
    text: foldText(`${country.name} ${otherNames(country.code)} ${country.code}`),
  })).sort((a, b) => a.country.name.localeCompare(b.country.name, language));

/** Where their phone is set up, as a guess for whoever cannot be located. */
function guessCode(): string | null {
  if (typeof navigator === "undefined") return null;
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    return (region && getCountryByIso2(region)?.code) ?? null;
  } catch {
    return null;
  }
}

function CountryRow({
  country,
  score,
  isHere,
  onChoose,
}: {
  country: CountryDefinition;
  score: number;
  isHere: boolean;
  onChoose: (country: CountryDefinition) => void;
}) {
  const t = useT();
  return (
    <li className="cv-row">
      <button type="button" onClick={() => onChoose(country)} className="row">
        <span className="text-[28px] leading-none">
          <Flag country={country} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-3 text-[17px] leading-snug break-words hyphens-auto text-ink">{country.name}</span>
          {isHere ? (
            <span className="block text-[13px] leading-snug text-sub">{t("You are here")}</span>
          ) : null}
        </span>
        {score > 0 ? (
          <span className="text-[15px] text-sub tabular-nums">
            {t("{n} point|{n} points", { n: score })}
          </span>
        ) : null}
      </button>
    </li>
  );
}

function CountrySearchModalComponent({
  open,
  onClose,
  title,
  note,
  scoresByCode,
  hereCode,
  leadersFirst,
  hitBy = [],
  onSelectCountry,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** What to know before choosing. */
  note?: string | undefined;
  scoresByCode: Readonly<Record<string, number>>;
  /** Where the visitor is connected from; first in the list, one tap away. */
  hereCode: string | null;
  /** Puts whoever has points on top, the best targets there are. */
  leadersFirst: boolean;
  /** Whoever hit the visitor's country last, to hit back; above everybody. */
  hitBy?: readonly CountryDefinition[];
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  // With a keyboard, start typing right away; on touch, show the list first.
  useEffect(() => {
    if (open && window.matchMedia("(hover: hover)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  const index = useMemo(() => indexIn(t.language), [t]);
  const firstCode = hereCode ?? (leadersFirst ? null : guessCode());
  const results = useMemo(() => {
    const clean = foldText(query.trim());
    return index
      .filter(({ text }) => text.includes(clean))
      .sort(
        (a, b) =>
          Number(b.text.startsWith(clean)) - Number(a.text.startsWith(clean)) ||
          Number(b.country.code === firstCode) - Number(a.country.code === firstCode),
      )
      .map((entry) => entry.country);
  }, [firstCode, index, query]);

  const choose = (country: CountryDefinition) => {
    inputRef.current?.blur();
    onSelectCountry(country);
    setQuery("");
    onClose();
  };

  // Only until they start looking for somebody else.
  const avengeable = query.trim() ? [] : hitBy;
  const leaders =
    leadersFirst && !query.trim()
      ? results
          .filter((country) => (scoresByCode[country.code] ?? 0) > 0 && !hitBy.includes(country))
          .sort((a, b) => (scoresByCode[b.code] ?? 0) - (scoresByCode[a.code] ?? 0))
          .slice(0, LEADERS_SHOWN)
      : [];
  const renderRow = (country: CountryDefinition) => (
    <CountryRow
      key={country.code}
      country={country}
      score={scoresByCode[country.code] ?? 0}
      isHere={country.code === hereCode}
      onChoose={choose}
    />
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Choose a country")}
      className="h-[calc(100dvh-var(--safe-top)-1rem)] lg:h-auto"
      header={
        <>
          <h2 className="pt-1.5 board text-[46px] leading-[0.88] text-balance text-ink lg:text-[38px]">
            {title}
          </h2>
          {note ? <p className="pt-1.5 text-[15px] leading-snug text-sub">{note}</p> : null}
        </>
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
              placeholder={t("Search")}
              aria-label={t("Search countries")}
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
            {t("No country called “{query}”. Yet.", { query })}
          </p>
        ) : (
          <>
            {avengeable.length > 0 ? (
              <>
                <h3 className="px-4 pt-1 pb-1.5 text-[13px] text-sub">{t("Hit you last")}</h3>
                <ul className="group-list mb-5">{avengeable.map(renderRow)}</ul>
              </>
            ) : null}
            {leaders.length > 0 ? (
              <>
                <h3 className="px-4 pt-1 pb-1.5 text-[13px] text-sub">{t("Winning now")}</h3>
                <ul className="group-list mb-5">{leaders.map(renderRow)}</ul>
              </>
            ) : null}
            {avengeable.length > 0 || leaders.length > 0 ? (
              <h3 className="px-4 pb-1.5 text-[13px] text-sub">{t("Every country")}</h3>
            ) : null}
            <ul className="group-list">{results.map(renderRow)}</ul>
          </>
        )}
      </SheetBody>
    </Sheet>
  );
}

export const CountrySearchModal = memo(CountrySearchModalComponent);
export default CountrySearchModal;
