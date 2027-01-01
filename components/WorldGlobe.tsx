"use client";

import { memo, useEffect, useEffectEvent, useMemo, useRef } from "react";
import { Globe as GlobeIcon, Minus, Plus } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { flagPosition } from "@/components/Flag";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { ThemeMode } from "@/hooks/useTheme";
import { drawAmmo, pictureOf } from "@/lib/ammo";
import type { AttackStream } from "@/lib/attackStream";
import { GlobeView } from "@/lib/globeView";

export const GLOBE_DATA_URL = "/globe.bin";

export interface CountryVoteVisual {
  votes: number;
  /** Attacks taken this hour. */
  hits: number;
  rank: number;
  colorHex?: string;
}

export interface WorldGlobeProps {
  selectedCountry: CountryDefinition | null;
  countryVisuals: Readonly<Record<string, CountryVoteVisual>>;
  /** Attacks that fly across the globe. */
  attackStream: AttackStream;
  /** The country that just won, while everybody looks at it. */
  champion: CountryDefinition | null;
  /** Codes of the countries that are in the new year. */
  revellers: string;
  /** The welcome covers it; the planet arrives once that is gone. */
  isWelcoming: boolean;
  /** Bump to send the camera back to the whole planet. */
  homeSignal: number;
  /** The visitor's own country, which the globe turns to. */
  homeLongitude: number | null;
  /** True while a panel hides the globe on phones. */
  isCovered: boolean;
  /** The menu lies over the lower part and will not step aside. */
  isMenuFixed: boolean;
  theme: ThemeMode;
  onSelectCountry: (country: CountryDefinition) => void;
  onClearSelection: () => void;
  onReady: () => void;
  onExplore: () => void;
  onCatch: () => void;
}

const CONTROL =
  "flex h-11 w-11 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-fill active:bg-fill-strong";

/** Attacks taken this hour before a country without points burns, and how many may. */
const FIRE_HITS = 2;
const MAX_FIRES = 6;

/** The upper part of .war-fade that still lets the globe through, see globals.css. */
const FADE_PART = 0.18;

const TWO_PANES_PX = 700;
/** Lets a page slide away before the globe starts drawing again. */
const AMMO_AFTER_MS = 1_500;
const RESUME_MS = 260;

/** Bars that come and go change the height by less than this. */
const BARS_PX = 150;

function paddingFor(hasSelection: boolean, innerHeight: number) {
  const { innerWidth } = window;
  // Beside the panel, a little larger than the room that is left.
  if (innerWidth >= TWO_PANES_PX) {
    return hasSelection
      ? { top: 40, right: 0, bottom: 24, left: 392 }
      : { top: -20, right: -40, bottom: -60, left: 392 };
  }
  if (hasSelection) {
    return { top: 116, right: 0, bottom: innerHeight * 0.56, left: 0 };
  }
  // A short screen keeps its few buttons at the very bottom.
  if (innerHeight < 700) {
    // An app's own bar can take a lot off the top: down by as much, same size.
    const inset =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--safe-top"),
      ) || 0;
    return {
      top: 60 + inset,
      right: -24,
      bottom: Math.min(215, innerHeight * 0.36) - inset,
      left: -24,
    };
  }
  // Close enough to run off both sides, with its lower edge behind the board.
  return {
    top: 80,
    right: -24,
    bottom: Math.min(275, innerHeight * 0.35),
    left: -24,
  };
}

function WorldGlobeComponent({
  selectedCountry,
  countryVisuals,
  attackStream,
  champion,
  revellers,
  isWelcoming,
  homeSignal,
  homeLongitude,
  isCovered,
  isMenuFixed,
  theme,
  onSelectCountry,
  onClearSelection,
  onReady,
  onExplore,
  onCatch,
}: WorldGlobeProps) {
  const t = useT();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<GlobeView | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, layout: 0 });

  const handleTap = useEffectEvent((code: string | null) => {
    const country = code ? getCountryByCode(code) : undefined;
    if (country) onSelectCountry(country);
    else onClearSelection();
  });

  // Written straight to the DOM: a render per mouse move would be wasteful.
  const handleHover = useEffectEvent(
    (code: string | null, x: number, y: number) => {
      const tooltip = tooltipRef.current;
      if (!tooltip) return;
      const country = code ? getCountryByCode(code) : undefined;
      tooltip.style.opacity = country ? "1" : "0";
      if (!country) return;
      const { votes = 0, hits = 0 } = countryVisuals[country.code] ?? {};
      const points =
        votes === 0
          ? t("No points")
          : t("{n} point|{n} points", { n: votes });
      const label =
        hits === 0
          ? points
          : `${points}, ${t("hit once|hit {n} times", { n: hits })}`;
      const [title, detail] = tooltip.children;
      const [flag, name] = title?.children ?? [];
      if (flag instanceof HTMLElement && name && detail && tooltip.dataset.key !== `${country.code}${label}`) {
        tooltip.dataset.key = `${country.code}${label}`;
        flag.style.backgroundPosition = flagPosition(country);
        name.textContent = country.name;
        detail.textContent = label;
      }
      const left = Math.min(x + 16, window.innerWidth - tooltip.offsetWidth - 12);
      tooltip.style.transform = `translate3d(${left}px, ${y + 18}px, 0)`;
    },
  );
  const handleReady = useEffectEvent(onReady);
  const handleExplore = useEffectEvent(onExplore);
  const handleCatch = useEffectEvent(onCatch);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const globe = new GlobeView(
      host,
      {
        onTap: (code) => handleTap(code),
        onHover: (code, x, y) => handleHover(code, x, y),
        onReady: () => handleReady(),
        onExplore: () => handleExplore(),
        onCatch: () => handleCatch(),
      },
      GLOBE_DATA_URL,
    );
    globeRef.current = globe;
    return () => {
      globeRef.current = null;
      globe.destroy();
    };
  }, []);

  useEffect(() => globeRef.current?.setTheme(theme), [theme]);

  // Nobody throws anything in the first seconds; the globe comes first.
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      const drawn = await drawAmmo();
      if (drawn) globeRef.current?.setAmmo(drawn.pixels, drawn.count);
    }, AMMO_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const heat: Record<string, string> = {};
    for (const [code, { colorHex }] of Object.entries(countryVisuals)) {
      if (colorHex) heat[code] = colorHex;
    }
    globeRef.current?.setHeat(heat);
  }, [countryVisuals]);

  // Beaten and without a point: that burns. Whoever leads is hit the most of
  // all, so hits alone would set the winner on fire.
  const marks = useMemo(() => {
    const entries = Object.entries(countryVisuals);
    const placeOf = (code: string) => getCountryByCode(code)?.coordinates ?? null;
    const fires = entries
      .filter(([, { hits, votes }]) => votes <= 0 && hits >= FIRE_HITS)
      .sort(([, a], [, b]) => b.hits - a.hits)
      .slice(0, MAX_FIRES)
      .flatMap(([code, { hits }]) => {
        const place = placeOf(code);
        return place ? [[...place, Math.min(1, hits / 20)]] : [];
      });
    const best = Math.max(0, ...entries.map(([, { votes }]) => votes));
    const leaders = entries.filter(([, { votes }]) => best > 0 && votes === best);
    // Nobody wears it while two share the lead.
    const leader = leaders.length === 1 ? placeOf(leaders[0]?.[0] ?? "") : null;
    return JSON.stringify([fires, leader]);
  }, [countryVisuals]);
  useEffect(() => {
    const [fires, leader] = JSON.parse(marks);
    globeRef.current?.setFires(fires, leader);
  }, [marks]);

  useEffect(() => {
    globeRef.current?.setRevellers(
      revellers.split(" ").flatMap((code) => {
        const country = getCountryByCode(code);
        return country ? [country.coordinates] : [];
      }),
    );
  }, [revellers]);

  const hasSelection = selectedCountry !== null;
  useEffect(() => {
    const apply = () => {
      const size = sizeRef.current;
      let layout = window.innerHeight;
      const host = hostRef.current;
      const isPhone = host && window.matchMedia("(pointer: coarse)").matches;
      if (isPhone) {
        // Bars slide in and out on phones. The canvas keeps its tallest size and
        // hangs over the edge: a new one for every step would stutter.
        const { innerWidth, innerHeight } = window;
        size.height =
          size.width === innerWidth ? Math.max(size.height, innerHeight) : innerHeight;
        // Nor does the globe move for them: it would slip from under the finger.
        if (
          size.width === innerWidth &&
          Math.abs(size.layout - innerHeight) < BARS_PX
        ) {
          layout = size.layout;
        }
        size.layout = layout;
        size.width = innerWidth;
        host.style.height = `${size.height}px`;
      }
      const padding = paddingFor(hasSelection, layout);
      if (isPhone) padding.bottom += size.height - layout;
      globeRef.current?.setPadding(padding);
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [hasSelection]);

  // On a phone the menu hides almost half of it; no need to draw that every frame.
  useEffect(() => {
    const fade = document.querySelector(".war-fade");
    if (!isMenuFixed || !fade) return;
    const measure = () => {
      const { top, height } = fade.getBoundingClientRect();
      const from = top + height * FADE_PART + 4;
      const whole = hostRef.current?.clientHeight ?? 0;
      globeRef.current?.setHidden(height > 0 ? Math.max(0, Math.floor(whole - from)) : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(fade);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      globeRef.current?.setHidden(0);
    };
  }, [isMenuFixed]);

  const hadSelectionRef = useRef(false);
  useEffect(() => {
    const isNext = hadSelectionRef.current;
    hadSelectionRef.current = selectedCountry !== null;
    globeRef.current?.select(selectedCountry?.code ?? null);
    if (selectedCountry) {
      globeRef.current?.flyToCountry(
        selectedCountry.code,
        selectedCountry.coordinates,
        isNext,
      );
    }
  }, [selectedCountry]);

  // The visitor's country can arrive late on a slow phone. By then they may be
  // exploring, so the first turn towards it never takes the globe from them.
  const isHomeKnownRef = useRef(false);
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || (homeSignal === 0 && homeLongitude === null)) return;
    const isFirst = !isHomeKnownRef.current;
    isHomeKnownRef.current = true;
    if (isFirst && homeSignal === 0 && globe.isTouched) return;
    globe.goHome(homeLongitude);
  }, [homeSignal, homeLongitude]);

  const wasWelcomingRef = useRef(false);
  useEffect(() => {
    if (wasWelcomingRef.current && !isWelcoming) globeRef.current?.arrive();
    wasWelcomingRef.current = isWelcoming;
  }, [isWelcoming]);

  const endCelebration = useEffectEvent(() =>
    globeRef.current?.endCelebration(homeLongitude),
  );
  useEffect(() => {
    if (!champion) return;
    globeRef.current?.celebrate(champion.code, champion.coordinates);
    return () => endCelebration();
  }, [champion]);

  // On a phone a page hides all of it; beside a panel it stays in view.
  useEffect(() => {
    if (isCovered) {
      globeRef.current?.setPaused(window.innerWidth < TWO_PANES_PX);
      return;
    }
    const timer = window.setTimeout(
      () => globeRef.current?.setPaused(false),
      RESUME_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isCovered]);

  useEffect(
    () =>
      attackStream.onStrike(({ from, to, isOwn, ammo }) =>
        globeRef.current?.strike(
          from.coordinates,
          to.coordinates,
          to.code,
          "#FF5A2A",
          isOwn,
          pictureOf(ammo),
        ),
      ),
    [attackStream],
  );

  return (
    <>
      <div
        ref={hostRef}
        role="img"
        aria-label={t("Globe of the war between countries")}
        className="fixed inset-0 h-full w-full touch-none bg-ground select-none"
      />
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className="surface pointer-events-none fixed top-0 left-0 z-10 hidden rounded-2xl px-3.5 py-2 opacity-0 transition-opacity duration-150 will-change-transform lg:block"
      >
        <p className="text-[14px] font-semibold whitespace-nowrap text-ink">
          <span className="flag me-1.5" />
          <span />
        </p>
        <p className="text-[13px] whitespace-nowrap text-sub tabular-nums" />
      </div>
      {/* Phones pinch; a mouse needs buttons. */}
      <div
        role="group"
        aria-label={t("Globe controls")}
        className="surface fixed right-(--side-right) bottom-7 z-20 hidden flex-col overflow-hidden rounded-full lg:flex"
      >
        <button
          type="button"
          aria-label={t("Zoom in")}
          onClick={() => globeRef.current?.zoomBy(1.7)}
          className={CONTROL}
        >
          <Plus className="h-5 w-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label={t("Zoom out")}
          onClick={() => globeRef.current?.zoomBy(1 / 1.7)}
          className={CONTROL}
        >
          <Minus className="h-5 w-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label={t("Show the whole globe")}
          onClick={() => globeRef.current?.goHome(homeLongitude)}
          className={CONTROL}
        >
          <GlobeIcon className="h-5 w-5" strokeWidth={1.9} />
        </button>
      </div>
    </>
  );
}

export const WorldGlobe = memo(WorldGlobeComponent);
