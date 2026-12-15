"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search } from "lucide-react";

import { COUNTRIES, type CountryDefinition } from "@/data/countries";
import { cn, formatCompactNumber } from "@/lib/utils";

type SearchFilterMode = "all" | "top" | "unclaimed" | "my-pick";

export interface CountrySearchModalProps {
  open: boolean;
  onClose: () => void;
  scoresByCode: Readonly<Record<string, number>>;
  rankByCode: Readonly<Record<string, number>>;
  lastVotedCountryCode?: string | null;
  onSelectCountry: (country: CountryDefinition) => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: SearchFilterMode; label: string }> = [
  { id: "all", label: "All" },
  { id: "top", label: "Top Ranked" },
  { id: "unclaimed", label: "Unclaimed" },
  { id: "my-pick", label: "My Pick" },
];

function CountrySearchModalComponent({
  open,
  onClose,
  scoresByCode,
  rankByCode,
  lastVotedCountryCode = null,
  onSelectCountry,
}: CountrySearchModalProps) {
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<SearchFilterMode>("all");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    const clean = query.trim().toLowerCase();
    let pool: CountryDefinition[] = clean
      ? COUNTRIES.filter(
          (c) =>
            c.name.toLowerCase().includes(clean) ||
            c.code.toLowerCase().includes(clean) ||
            c.continent.toLowerCase().includes(clean),
        )
      : [...COUNTRIES];

    if (filterMode === "top") {
      pool = pool
        .filter((c) => (scoresByCode[c.code] ?? 0) > 0)
        .sort(
          (a, b) =>
            (scoresByCode[b.code] ?? 0) - (scoresByCode[a.code] ?? 0) ||
            a.name.localeCompare(b.name, "en"),
        );
    } else if (filterMode === "unclaimed") {
      pool = pool.filter((c) => (scoresByCode[c.code] ?? 0) === 0);
    } else if (filterMode === "my-pick") {
      pool = lastVotedCountryCode
        ? pool.filter((c) => c.code === lastVotedCountryCode)
        : [];
    }

    return pool.slice(0, 35);
  }, [filterMode, lastVotedCountryCode, query, scoresByCode]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search any country"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/25 dark:bg-black/60"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{
              type: "spring",
              stiffness: 460,
              damping: 34,
              mass: 0.78,
            }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-black/[0.08] bg-white/[0.97] shadow-[0_24px_70px_rgba(0,0,0,0.2)] dark:border-white/[0.1] dark:bg-[#0D121B]/[0.97] dark:shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
          >
            <div className="border-b border-black/[0.08] px-4 pt-3.5 pb-3 dark:border-white/[0.08]">
              <div className="flex items-center gap-3">
                <Search
                  className="h-4.5 w-4.5 shrink-0 text-[#86868B] dark:text-[#98989F]"
                  strokeWidth={2}
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results[0]) {
                      onSelectCountry(results[0]);
                      setQuery("");
                      onClose();
                    }
                  }}
                  placeholder="Jump to any nation (e.g. Turkiye, Japan, Monaco)..."
                  className="min-h-[44px] min-w-0 flex-1 bg-transparent text-base text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none sm:text-sm dark:text-[#F5F5F7] dark:placeholder:text-[#98989F]"
                />
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {FILTER_OPTIONS.map((opt) => {
                  const active = filterMode === opt.id;
                  const disabled = opt.id === "my-pick" && !lastVotedCountryCode;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setFilterMode(opt.id)}
                      className={cn(
                        "inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3.5 text-xs font-semibold transition-colors sm:min-h-[34px] sm:px-2.5 sm:text-[11px]",
                        active
                          ? "cursor-pointer bg-[#1D1D1F] text-white dark:bg-white dark:text-[#0D121B]"
                          : disabled
                            ? "cursor-not-allowed bg-black/[0.03] text-[#86868B]/45 dark:bg-white/[0.03] dark:text-white/25"
                            : "cursor-pointer bg-black/[0.05] text-[#86868B] hover:text-[#1D1D1F] dark:bg-white/[0.06] dark:text-[#98989F] dark:hover:text-[#F5F5F7]",
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[55vh] overflow-y-auto overscroll-contain p-2">
              {results.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#86868B] dark:text-[#98989F]">
                  {filterMode === "top"
                    ? "No ranked countries yet. Cast the first vote!"
                    : filterMode === "my-pick"
                      ? "You haven't voted in the current 4-hour window yet."
                      : query.trim()
                        ? `No country matches “${query}”`
                        : "No matching countries found."}
                </p>
              ) : (
                <ul className="space-y-1">
                  {results.map((country) => {
                    const votes = scoresByCode[country.code] ?? 0;
                    const rank = rankByCode[country.code] ?? 0;

                    return (
                      <li key={country.code}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCountry(country);
                            setQuery("");
                            onClose();
                          }}
                          className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F5F7] dark:hover:bg-white/[0.08]"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xl leading-none">
                              {country.flag}
                            </span>
                            <div>
                              <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                                {country.name}
                              </p>
                              <p className="text-[11px] text-[#86868B] dark:text-[#98989F]">
                                {country.continent} · {country.code}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 text-xs tabular-nums">
                            {rank > 0 ? (
                              <span className="rounded-full bg-[#007AFF]/10 px-2 py-0.5 text-[11px] font-semibold text-[#007AFF] dark:text-[#64D2FF]">
                                #{rank} · {formatCompactNumber(votes)}{" "}
                                {votes === 1 ? "Person" : "People"}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-[#86868B] dark:text-[#98989F]">
                                0 People
                              </span>
                            )}
                            <ArrowRight className="h-3.5 w-3.5 text-[#86868B] transition-transform group-hover:translate-x-0.5 dark:text-[#98989F]" />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export const CountrySearchModal = memo(CountrySearchModalComponent);
export default CountrySearchModal;
