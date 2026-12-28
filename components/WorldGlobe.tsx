"use client";

import { memo, useEffect, useEffectEvent, useRef } from "react";
import { Globe as GlobeIcon, Minus, Plus } from "lucide-react";

import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { ThemeMode } from "@/hooks/useTheme";
import { Globe } from "@/lib/globe";
import { formatCompactNumber } from "@/lib/utils";

export const GLOBE_DATA_URL = "/globe.bin";

export interface CountryVoteVisual {
  votes: number;
  rank: number;
  colorHex?: string;
}

export interface VotePulseTarget {
  code: string;
  coordinates: readonly [number, number];
  colorHex?: string;
  seq: number;
}

export interface WorldGlobeProps {
  selectedCountry: CountryDefinition | null;
  countryVisuals: Readonly<Record<string, CountryVoteVisual>>;
  votePulse: VotePulseTarget | null;
  /** Bump to send the camera back to the whole planet. */
  homeSignal: number;
  /** True while a panel hides the globe on phones. */
  isCovered: boolean;
  theme: ThemeMode;
  onSelectCountry: (country: CountryDefinition) => void;
  onClearSelection: () => void;
  onReady: () => void;
}

const CONTROL =
  "flex h-11 w-11 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-fill active:bg-fill-strong";

function paddingFor(hasSelection: boolean) {
  if (window.innerWidth >= 1024) {
    return { top: 60, right: hasSelection ? 440 : 0, bottom: 205, left: 0 };
  }
  return hasSelection
    ? { top: 124, right: 0, bottom: window.innerHeight * 0.6, left: 0 }
    : { top: 124, right: 0, bottom: 230, left: 0 };
}

function WorldGlobeComponent({
  selectedCountry,
  countryVisuals,
  votePulse,
  homeSignal,
  isCovered,
  theme,
  onSelectCountry,
  onClearSelection,
  onReady,
}: WorldGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const globeRef = useRef<Globe | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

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
      const votes = countryVisuals[country.code]?.votes ?? 0;
      const label =
        votes === 0
          ? "Suspiciously calm"
          : `${formatCompactNumber(votes)} ${votes === 1 ? "complaint" : "complaints"}`;
      const [name, detail] = tooltip.children;
      if (name && detail && tooltip.dataset.key !== `${country.code}${votes}`) {
        tooltip.dataset.key = `${country.code}${votes}`;
        name.textContent = `${country.flag} ${country.name}`;
        detail.textContent = label;
      }
      const left = Math.min(x + 16, window.innerWidth - tooltip.offsetWidth - 12);
      tooltip.style.transform = `translate3d(${left}px, ${y + 18}px, 0)`;
    },
  );
  const handleReady = useEffectEvent(onReady);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let globe: Globe;
    try {
      globe = new Globe(
        canvas,
        {
          onTap: (code) => handleTap(code),
          onHover: (code, x, y) => handleHover(code, x, y),
          onReady: () => handleReady(),
        },
        GLOBE_DATA_URL,
      );
    } catch {
      // No WebGL: the country list still does everything the globe does.
      return;
    }
    globeRef.current = globe;
    return () => {
      globeRef.current = null;
      globe.destroy();
    };
  }, []);

  useEffect(() => globeRef.current?.setTheme(theme), [theme]);

  useEffect(() => {
    const heat: Record<string, string> = {};
    for (const [code, { colorHex }] of Object.entries(countryVisuals)) {
      if (colorHex) heat[code] = colorHex;
    }
    globeRef.current?.setHeat(heat);
  }, [countryVisuals]);

  const hasSelection = selectedCountry !== null;
  useEffect(() => {
    const apply = () => globeRef.current?.setPadding(paddingFor(hasSelection));
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [hasSelection]);

  useEffect(() => {
    globeRef.current?.select(selectedCountry?.code ?? null);
    if (selectedCountry) {
      globeRef.current?.flyToCountry(
        selectedCountry.code,
        selectedCountry.coordinates,
      );
    }
  }, [selectedCountry]);

  useEffect(() => {
    if (homeSignal > 0) globeRef.current?.goHome();
  }, [homeSignal]);

  useEffect(() => globeRef.current?.setPaused(isCovered), [isCovered]);

  useEffect(() => {
    if (!votePulse) return;
    globeRef.current?.pulse(
      votePulse.code,
      votePulse.coordinates,
      votePulse.colorHex ?? "#FF5A2A",
    );
  }, [votePulse]);

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Globe of complaints by country"
        className="fixed inset-0 h-full w-full touch-none bg-ground select-none"
      />
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className="surface pointer-events-none fixed top-0 left-0 z-10 hidden rounded-2xl px-3.5 py-2 opacity-0 transition-opacity duration-150 will-change-transform lg:block"
      >
        <p className="text-[14px] font-semibold whitespace-nowrap text-ink" />
        <p className="text-[13px] whitespace-nowrap text-sub tabular-nums" />
      </div>
      {/* Phones pinch; a mouse needs buttons. */}
      <div
        role="group"
        aria-label="Globe controls"
        className="surface fixed right-6 bottom-7 z-20 hidden flex-col overflow-hidden rounded-full lg:flex"
      >
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => globeRef.current?.zoomBy(1.7)}
          className={CONTROL}
        >
          <Plus className="h-5 w-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => globeRef.current?.zoomBy(1 / 1.7)}
          className={CONTROL}
        >
          <Minus className="h-5 w-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label="Show the whole globe"
          onClick={() => globeRef.current?.goHome()}
          className={CONTROL}
        >
          <GlobeIcon className="h-5 w-5" strokeWidth={1.9} />
        </button>
      </div>
    </>
  );
}

export const WorldGlobe = memo(WorldGlobeComponent);
