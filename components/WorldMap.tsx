"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { memo, useCallback, useEffect, useRef } from "react";
import { Globe, Minus, Plus } from "lucide-react";
import {
  Map as MapLibreMap,
  getWorkerUrl,
  prewarm,
  setWorkerCount,
  setWorkerUrl,
  type ExpressionSpecification,
  type GeoJSONSource,
  type MapGeoJSONFeature,
  type MapMouseEvent,
  type StyleSpecification,
} from "maplibre-gl";

import { type CountryDefinition } from "@/data/countries";
import type { ThemeMode } from "@/hooks/useTheme";
import {
  isPlayableCountryFeature,
  mapPropertiesToCountry,
} from "@/lib/isoMapper";
import { cn, formatCompactNumber } from "@/lib/utils";

const WORLD_GEOJSON_URL = "/data/world.geojson";
const WORLD_SOURCE_ID = "world-countries";

const INITIAL_CENTER: [number, number] = [18, 22];
const INITIAL_ZOOM = 2.05;
const HOVER_MOVE_DELTA_PX = 1.5;

const BACKGROUND_LAYER_ID = "ocean-background";
const COUNTRIES_FILL_LAYER_ID = "countries-fill";
const COUNTRIES_BORDER_LAYER_ID = "countries-border";
const VOTE_PULSE_SOURCE_ID = "vote-pulse";
const VOTE_PULSE_LAYER_ID = "vote-pulse-ring";
const HAS_VOTE_COLOR_EXPRESSION: ExpressionSpecification = [
  "to-boolean",
  ["coalesce", ["feature-state", "color_hex"], ""],
];

interface MapThemePalette {
  ocean: string;
  unclaimedFill: string;
  hoverUnclaimedFill: string;
  unclaimedOpacity: number;
  votedOpacity: number;
  unclaimedBorder: string;
  votedBorder: string;
  activeBorder: string;
}

const MAP_THEME_PALETTES: Record<ThemeMode, MapThemePalette> = {
  light: {
    ocean: "#DCE6F2",
    unclaimedFill: "#FCFCFD",
    hoverUnclaimedFill: "#E9F2FF",
    unclaimedOpacity: 1,
    votedOpacity: 0.88,
    unclaimedBorder: "rgba(170, 182, 198, 0.82)",
    votedBorder: "rgba(255, 255, 255, 0.96)",
    activeBorder: "#007AFF",
  },
  dark: {
    ocean: "#070B12",
    unclaimedFill: "#121824",
    hoverUnclaimedFill: "#1C273B",
    unclaimedOpacity: 1,
    votedOpacity: 0.88,
    unclaimedBorder: "rgba(255, 255, 255, 0.11)",
    votedBorder: "rgba(255, 255, 255, 0.7)",
    activeBorder: "#64D2FF",
  },
};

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

export interface WorldMapProps {
  selectedCountryCode?: string | null;
  countryVisuals?: Readonly<Record<string, CountryVoteVisual>>;
  focusCoordinates?: readonly [number, number] | null;
  votePulse?: VotePulseTarget | null;
  onSelectCountry?: (country: CountryDefinition) => void;
  onClearSelection?: () => void;
  onMapReady?: () => void;
  theme?: ThemeMode;
  className?: string;
}

function buildHasVoteColorExpression(): ExpressionSpecification {
  return HAS_VOTE_COLOR_EXPRESSION;
}

function buildFillColorExpression(
  palette: MapThemePalette,
): ExpressionSpecification {
  return [
    "case",
    buildHasVoteColorExpression(),
    ["coalesce", ["feature-state", "color_hex"], palette.unclaimedFill],
    ["boolean", ["feature-state", "hover"], false],
    palette.hoverUnclaimedFill,
    ["boolean", ["feature-state", "selected"], false],
    palette.hoverUnclaimedFill,
    palette.unclaimedFill,
  ];
}

function buildFillOpacityExpression(
  palette: MapThemePalette,
): ExpressionSpecification {
  return [
    "case",
    buildHasVoteColorExpression(),
    palette.votedOpacity,
    palette.unclaimedOpacity,
  ];
}

function buildBorderColorExpression(
  palette: MapThemePalette,
): ExpressionSpecification {
  return [
    "case",
    [
      "any",
      ["boolean", ["feature-state", "hover"], false],
      ["boolean", ["feature-state", "selected"], false],
    ],
    palette.activeBorder,
    buildHasVoteColorExpression(),
    palette.votedBorder,
    palette.unclaimedBorder,
  ];
}

function createInlineWorldStyle(theme: ThemeMode): StyleSpecification {
  const palette = MAP_THEME_PALETTES[theme];

  return {
    version: 8,
    name: `world-throne-${theme}`,
    sources: {
      [WORLD_SOURCE_ID]: {
        type: "geojson",
        data: WORLD_GEOJSON_URL,
        promoteId: "ISO_A3",
        tolerance: 0.65,
        buffer: 64,
        maxzoom: 8,
      },
      [VOTE_PULSE_SOURCE_ID]: {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      },
    },
    layers: [
      {
        id: BACKGROUND_LAYER_ID,
        type: "background",
        paint: {
          "background-color": palette.ocean,
        },
      },
      {
        id: COUNTRIES_FILL_LAYER_ID,
        type: "fill",
        source: WORLD_SOURCE_ID,
        paint: {
          "fill-antialias": false,
          "fill-color": buildFillColorExpression(palette),
          "fill-opacity": buildFillOpacityExpression(palette),
        },
      },
      {
        id: COUNTRIES_BORDER_LAYER_ID,
        type: "line",
        source: WORLD_SOURCE_ID,
        layout: {
          "line-join": "miter",
          "line-cap": "butt",
        },
        paint: {
          "line-color": buildBorderColorExpression(palette),
          "line-width": [
            "case",
            [
              "any",
              ["boolean", ["feature-state", "hover"], false],
              ["boolean", ["feature-state", "selected"], false],
            ],
            2,
            0.9,
          ],
        },
      },
      {
        id: VOTE_PULSE_LAYER_ID,
        type: "circle",
        source: VOTE_PULSE_SOURCE_ID,
        paint: {
          "circle-radius": 12,
          "circle-color": "#30D158",
          "circle-opacity": 0,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#30D158",
          "circle-stroke-opacity": 0,
        },
      },
    ],
  };
}

const CACHED_INLINE_STYLES: Record<ThemeMode, StyleSpecification> = {
  light: createInlineWorldStyle("light"),
  dark: createInlineWorldStyle("dark"),
};

function buildInlineWorldStyle(theme: ThemeMode): StyleSpecification {
  return CACHED_INLINE_STYLES[theme];
}

function applyThemeToLoadedMap(map: MapLibreMap, theme: ThemeMode) {
  const palette = MAP_THEME_PALETTES[theme];

  if (map.getLayer(BACKGROUND_LAYER_ID)) {
    map.setPaintProperty(BACKGROUND_LAYER_ID, "background-color", palette.ocean);
  }
  if (map.getLayer(COUNTRIES_FILL_LAYER_ID)) {
    map.setPaintProperty(
      COUNTRIES_FILL_LAYER_ID,
      "fill-color",
      buildFillColorExpression(palette),
    );
    map.setPaintProperty(
      COUNTRIES_FILL_LAYER_ID,
      "fill-opacity",
      buildFillOpacityExpression(palette),
    );
  }
  if (map.getLayer(COUNTRIES_BORDER_LAYER_ID)) {
    map.setPaintProperty(
      COUNTRIES_BORDER_LAYER_ID,
      "line-color",
      buildBorderColorExpression(palette),
    );
  }
}

function syncSelectedFeature(
  map: MapLibreMap,
  appliedSelectedIsoRef: { current: string | null },
  nextCode: string | null,
) {
  if (!map.getSource(WORLD_SOURCE_ID)) return;

  if (
    appliedSelectedIsoRef.current &&
    appliedSelectedIsoRef.current !== nextCode
  ) {
    map.setFeatureState(
      { source: WORLD_SOURCE_ID, id: appliedSelectedIsoRef.current },
      { selected: false },
    );
  }

  if (nextCode) {
    map.setFeatureState(
      { source: WORLD_SOURCE_ID, id: nextCode },
      { selected: true },
    );
  }

  appliedSelectedIsoRef.current = nextCode ?? null;
}

function syncCountryVisuals(
  map: MapLibreMap,
  appliedColorMapRef: { current: Map<string, string> },
  entries: Readonly<Record<string, CountryVoteVisual>> | undefined,
) {
  if (!map.getSource(WORLD_SOURCE_ID)) return;

  const nextEntries = entries ?? {};
  const prevMap = appliedColorMapRef.current;

  for (const prevCode of prevMap.keys()) {
    const nextColor = nextEntries[prevCode]?.colorHex;
    if (!nextColor) {
      map.setFeatureState(
        { source: WORLD_SOURCE_ID, id: prevCode },
        { color_hex: null },
      );
      prevMap.delete(prevCode);
    }
  }

  for (const [code, meta] of Object.entries(nextEntries)) {
    if (!meta.colorHex) continue;
    if (prevMap.get(code) !== meta.colorHex) {
      map.setFeatureState(
        { source: WORLD_SOURCE_ID, id: code },
        { color_hex: meta.colorHex },
      );
      prevMap.set(code, meta.colorHex);
    }
  }
}

function WorldMapComponent({
  selectedCountryCode = null,
  countryVisuals,
  focusCoordinates = null,
  votePulse = null,
  onSelectCountry,
  onClearSelection,
  onMapReady,
  theme = "dark",
  className,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const isLoadedRef = useRef(false);
  const isInteractingRef = useRef(false);
  const hoveredIdRef = useRef<string | number | null>(null);
  const hoveredIsoRef = useRef<string | null>(null);
  const selectedCodeRef = useRef<string | null>(selectedCountryCode);
  const visualsRef = useRef<
    Readonly<Record<string, CountryVoteVisual>> | undefined
  >(countryVisuals);
  const themeRef = useRef<ThemeMode>(theme);
  const appliedColorMapRef = useRef<Map<string, string>>(new Map());
  const appliedSelectedIsoRef = useRef<string | null>(null);
  const onSelectCountryRef = useRef(onSelectCountry);
  const onClearSelectionRef = useRef(onClearSelection);
  const onMapReadyRef = useRef(onMapReady);

  const viewportSizeRef = useRef({ width: 1280, height: 720 });
  const tooltipSizeRef = useRef({ width: 210, height: 68 });
  const latestMousePointRef = useRef<{ x: number; y: number } | null>(null);
  const lastQueriedPointRef = useRef<{ x: number; y: number } | null>(null);
  const hoveredTooltipScoreKeyRef = useRef<string>("");
  const pendingMoveRafRef = useRef<number | null>(null);
  const pendingZoomRafRef = useRef<number | null>(null);
  const pendingPulseRafRef = useRef<number | null>(null);

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipFlagRef = useRef<HTMLSpanElement | null>(null);
  const tooltipNameRef = useRef<HTMLSpanElement | null>(null);
  const tooltipContinentRef = useRef<HTMLSpanElement | null>(null);
  const tooltipVotesRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRankDotRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRankTextRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    onSelectCountryRef.current = onSelectCountry;
  }, [onSelectCountry]);

  useEffect(() => {
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection]);

  useEffect(() => {
    onMapReadyRef.current = onMapReady;
  }, [onMapReady]);

  useEffect(() => {
    selectedCodeRef.current = selectedCountryCode;
  }, [selectedCountryCode]);

  useEffect(() => {
    visualsRef.current = countryVisuals;
  }, [countryVisuals]);

  useEffect(() => {
    themeRef.current = theme;
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    applyThemeToLoadedMap(map, theme);
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isDisposed = false;
    isLoadedRef.current = false;

    viewportSizeRef.current = {
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight,
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      viewportSizeRef.current = {
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      };
    });
    resizeObserver.observe(container);

    const workerUrl = `${window.location.origin}/workers/maplibre-gl-worker.mjs`;
    if (getWorkerUrl() !== workerUrl) {
      setWorkerUrl(workerUrl);
      setWorkerCount(1);
      prewarm();
    }

    const deviceRatio = window.devicePixelRatio || 1;
    const map = new MapLibreMap({
      container,
      style: buildInlineWorldStyle(themeRef.current),
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: 1.35,
      maxZoom: 8,
      pitch: 0,
      maxPitch: 0,
      bearing: 0,
      fadeDuration: 0,
      refreshExpiredTiles: false,
      pixelRatio: Math.min(deviceRatio, 1.5),
      maxTileCacheSize: 48,
      cancelPendingTileRequestsWhileZooming: true,
      renderWorldCopies: false,
      dragPan: {
        linearity: 0.25,
        deceleration: 2200,
        maxSpeed: 2800,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      },
      dragRotate: false,
      scrollZoom: {
        around: "center",
      },
      touchZoomRotate: true,
      touchPitch: false,
      pitchWithRotate: false,
      attributionControl: false,
      canvasContextAttributes: {
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      },
    });

    map.touchZoomRotate.disableRotation();
    map.scrollZoom.setWheelZoomRate(1 / 240);
    map.scrollZoom.setZoomRate(1 / 120);

    mapRef.current = map;

    const hideTooltip = () => {
      hoveredIsoRef.current = null;
      hoveredTooltipScoreKeyRef.current = "";
      if (tooltipRef.current) {
        tooltipRef.current.style.opacity = "0";
      }
    };

    const updateTooltipImperatively = (
      country: CountryDefinition,
      clientX: number,
      clientY: number,
    ) => {
      const tooltipEl = tooltipRef.current;
      if (!tooltipEl) return;

      const info = visualsRef.current?.[country.code];
      const votes = info?.votes ?? 0;
      const rank = info?.rank ?? 0;
      const accentColor = info?.colorHex ?? null;
      const scoreKey = `${votes}|${rank}|${accentColor ?? ""}`;

      if (hoveredIsoRef.current !== country.code) {
        hoveredIsoRef.current = country.code;

        if (tooltipFlagRef.current) {
          tooltipFlagRef.current.textContent = country.flag;
        }
        if (tooltipNameRef.current) {
          tooltipNameRef.current.textContent = country.name;
        }
        if (tooltipContinentRef.current) {
          tooltipContinentRef.current.textContent = country.code;
        }

        hoveredTooltipScoreKeyRef.current = "";
        tooltipSizeRef.current = {
          width: tooltipEl.offsetWidth || 210,
          height: tooltipEl.offsetHeight || 68,
        };
      }

      if (hoveredTooltipScoreKeyRef.current !== scoreKey) {
        hoveredTooltipScoreKeyRef.current = scoreKey;
        if (tooltipVotesRef.current) {
          tooltipVotesRef.current.textContent =
            votes === 1 ? "1 Person" : `${formatCompactNumber(votes)} People`;
        }
        if (tooltipRankDotRef.current) {
          tooltipRankDotRef.current.style.backgroundColor =
            accentColor ?? "#86868B";
        }
        if (tooltipRankTextRef.current) {
          tooltipRankTextRef.current.textContent =
            rank > 0 ? `Rank #${rank}` : "Tap to Vote";
        }
      }

      const { width: tooltipWidth, height: tooltipHeight } =
        tooltipSizeRef.current;
      const { width: viewportWidth, height: viewportHeight } =
        viewportSizeRef.current;

      const offsetX =
        clientX + tooltipWidth + 24 > viewportWidth
          ? clientX - tooltipWidth - 14
          : clientX + 16;
      const offsetY =
        clientY + tooltipHeight + 24 > viewportHeight
          ? clientY - tooltipHeight - 14
          : clientY + 16;

      tooltipEl.style.transform = `translate3d(${Math.max(8, offsetX)}px, ${Math.max(8, offsetY)}px, 0)`;
      tooltipEl.style.opacity = "1";
    };

    const clearHoverState = () => {
      lastQueriedPointRef.current = null;
      if (hoveredIdRef.current !== null && map.getSource(WORLD_SOURCE_ID)) {
        map.setFeatureState(
          { source: WORLD_SOURCE_ID, id: hoveredIdRef.current },
          { hover: false },
        );
      }
      hoveredIdRef.current = null;
      map.getCanvas().style.cursor = "";
      hideTooltip();
    };

    const processHoverFrame = () => {
      pendingMoveRafRef.current = null;
      if (isDisposed || isInteractingRef.current || !latestMousePointRef.current) {
        return;
      }

      const pt = latestMousePointRef.current;
      const lastPt = lastQueriedPointRef.current;
      const movedEnough =
        !lastPt ||
        Math.abs(pt.x - lastPt.x) >= HOVER_MOVE_DELTA_PX ||
        Math.abs(pt.y - lastPt.y) >= HOVER_MOVE_DELTA_PX;

      if (!movedEnough && hoveredIsoRef.current && tooltipRef.current) {
        const { width: tooltipWidth, height: tooltipHeight } =
          tooltipSizeRef.current;
        const { width: viewportWidth, height: viewportHeight } =
          viewportSizeRef.current;
        const offsetX =
          pt.x + tooltipWidth + 24 > viewportWidth
            ? pt.x - tooltipWidth - 14
            : pt.x + 16;
        const offsetY =
          pt.y + tooltipHeight + 24 > viewportHeight
            ? pt.y - tooltipHeight - 14
            : pt.y + 16;
        tooltipRef.current.style.transform = `translate3d(${Math.max(8, offsetX)}px, ${Math.max(8, offsetY)}px, 0)`;
        return;
      }

      lastQueriedPointRef.current = pt;
      const features = map.queryRenderedFeatures([pt.x, pt.y], {
        layers: [COUNTRIES_FILL_LAYER_ID],
      });
      const feature = features[0] as MapGeoJSONFeature | undefined;

      if (!feature || !isPlayableCountryFeature(feature.properties)) {
        clearHoverState();
        return;
      }

      const featureId = feature.id;
      if (featureId === undefined || featureId === null) {
        clearHoverState();
        return;
      }

      if (hoveredIdRef.current !== featureId) {
        if (hoveredIdRef.current !== null && map.getSource(WORLD_SOURCE_ID)) {
          map.setFeatureState(
            { source: WORLD_SOURCE_ID, id: hoveredIdRef.current },
            { hover: false },
          );
        }
        hoveredIdRef.current = featureId;
        map.setFeatureState(
          { source: WORLD_SOURCE_ID, id: featureId },
          { hover: true },
        );
        map.getCanvas().style.cursor = "pointer";
      }

      const country = mapPropertiesToCountry(feature.properties);
      if (country) {
        updateTooltipImperatively(country, pt.x, pt.y);
      }
    };

    const handleCanvasMouseMove = (event: MapMouseEvent) => {
      if (isInteractingRef.current) return;
      const oe = event.originalEvent as PointerEvent | MouseEvent | undefined;
      if (oe && "pointerType" in oe && oe.pointerType === "touch") {
        return;
      }
      latestMousePointRef.current = { x: event.point.x, y: event.point.y };
      if (pendingMoveRafRef.current === null) {
        pendingMoveRafRef.current = requestAnimationFrame(processHoverFrame);
      }
    };

    const handleCanvasMouseOut = () => {
      latestMousePointRef.current = null;
      if (pendingMoveRafRef.current !== null) {
        cancelAnimationFrame(pendingMoveRafRef.current);
        pendingMoveRafRef.current = null;
      }
      clearHoverState();
    };

    const handleCanvasClick = (event: MapMouseEvent) => {
      const features = map.queryRenderedFeatures(event.point, {
        layers: [COUNTRIES_FILL_LAYER_ID],
      });
      const feature = features[0] as MapGeoJSONFeature | undefined;
      if (feature && isPlayableCountryFeature(feature.properties)) {
        const country = mapPropertiesToCountry(feature.properties);
        if (country) {
          onSelectCountryRef.current?.(country);
          return;
        }
      }
      onClearSelectionRef.current?.();
    };

    const handleMoveStart = () => {
      isInteractingRef.current = true;
      lastQueriedPointRef.current = null;
      if (pendingMoveRafRef.current !== null) {
        cancelAnimationFrame(pendingMoveRafRef.current);
        pendingMoveRafRef.current = null;
      }
      hideTooltip();
    };

    const handleMoveEnd = () => {
      isInteractingRef.current = false;
      if (latestMousePointRef.current && pendingMoveRafRef.current === null) {
        pendingMoveRafRef.current = requestAnimationFrame(processHoverFrame);
      }
    };

    map.on("load", () => {
      if (isDisposed) return;

      isLoadedRef.current = true;
      applyThemeToLoadedMap(map, themeRef.current);
      syncCountryVisuals(map, appliedColorMapRef, visualsRef.current);
      syncSelectedFeature(
        map,
        appliedSelectedIsoRef,
        selectedCodeRef.current,
      );

      map.on("mousemove", handleCanvasMouseMove);
      map.on("mouseout", handleCanvasMouseOut);
      map.on("movestart", handleMoveStart);
      map.on("moveend", handleMoveEnd);
      map.on("click", handleCanvasClick);

      map.once("idle", () => {
        if (!isDisposed) {
          onMapReadyRef.current?.();
        }
      });
    });

    return () => {
      isDisposed = true;
      isLoadedRef.current = false;
      if (pendingMoveRafRef.current !== null) {
        cancelAnimationFrame(pendingMoveRafRef.current);
      }
      if (pendingZoomRafRef.current !== null) {
        cancelAnimationFrame(pendingZoomRafRef.current);
      }
      if (pendingPulseRafRef.current !== null) {
        cancelAnimationFrame(pendingPulseRafRef.current);
      }
      resizeObserver.disconnect();
      map.off("mousemove", handleCanvasMouseMove);
      map.off("mouseout", handleCanvasMouseOut);
      map.off("movestart", handleMoveStart);
      map.off("moveend", handleMoveEnd);
      map.off("click", handleCanvasClick);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    syncSelectedFeature(map, appliedSelectedIsoRef, selectedCountryCode);
  }, [selectedCountryCode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    syncCountryVisuals(map, appliedColorMapRef, countryVisuals);
  }, [countryVisuals]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoordinates) return;

    if (pendingZoomRafRef.current !== null) {
      cancelAnimationFrame(pendingZoomRafRef.current);
    }

    pendingZoomRafRef.current = requestAnimationFrame(() => {
      pendingZoomRafRef.current = null;
      map.flyTo({
        center: [focusCoordinates[0], focusCoordinates[1]],
        zoom: Math.max(map.getZoom(), 3.2),
        duration: 420,
        easing: (t) => 1 - Math.pow(1 - t, 3),
        essential: true,
      });
    });
  }, [focusCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current || !votePulse) return;

    const pulseSource = map.getSource(VOTE_PULSE_SOURCE_ID) as
      | GeoJSONSource
      | undefined;
    if (!pulseSource || !map.getLayer(VOTE_PULSE_LAYER_ID)) return;

    if (pendingPulseRafRef.current !== null) {
      cancelAnimationFrame(pendingPulseRafRef.current);
      pendingPulseRafRef.current = null;
    }

    const pulseColor = votePulse.colorHex ?? "#30D158";
    map.setPaintProperty(VOTE_PULSE_LAYER_ID, "circle-color", pulseColor);
    map.setPaintProperty(VOTE_PULSE_LAYER_ID, "circle-stroke-color", pulseColor);

    pulseSource.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [votePulse.coordinates[0], votePulse.coordinates[1]],
          },
          properties: {},
        },
      ],
    });

    const durationMs = 920;
    const startTime = performance.now();

    const stepPulse = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);

      map.setPaintProperty(
        VOTE_PULSE_LAYER_ID,
        "circle-radius",
        10 + eased * 64,
      );
      map.setPaintProperty(
        VOTE_PULSE_LAYER_ID,
        "circle-opacity",
        Math.max(0, 0.34 * (1 - progress)),
      );
      map.setPaintProperty(
        VOTE_PULSE_LAYER_ID,
        "circle-stroke-opacity",
        Math.max(0, 0.9 * (1 - progress)),
      );

      if (progress < 1) {
        pendingPulseRafRef.current = requestAnimationFrame(stepPulse);
      } else {
        pendingPulseRafRef.current = null;
        pulseSource.setData({
          type: "FeatureCollection",
          features: [],
        });
      }
    };

    pendingPulseRafRef.current = requestAnimationFrame(stepPulse);
  }, [votePulse]);

  const handleZoomIn = useCallback(() => {
    if (pendingZoomRafRef.current !== null) {
      cancelAnimationFrame(pendingZoomRafRef.current);
    }
    pendingZoomRafRef.current = requestAnimationFrame(() => {
      pendingZoomRafRef.current = null;
      mapRef.current?.zoomIn({
        duration: 160,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
    });
  }, []);

  const handleZoomOut = useCallback(() => {
    if (pendingZoomRafRef.current !== null) {
      cancelAnimationFrame(pendingZoomRafRef.current);
    }
    pendingZoomRafRef.current = requestAnimationFrame(() => {
      pendingZoomRafRef.current = null;
      mapRef.current?.zoomOut({
        duration: 160,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
    });
  }, []);

  const handleResetWorldView = useCallback(() => {
    if (pendingZoomRafRef.current !== null) {
      cancelAnimationFrame(pendingZoomRafRef.current);
    }
    pendingZoomRafRef.current = requestAnimationFrame(() => {
      pendingZoomRafRef.current = null;
      mapRef.current?.flyTo({
        center: INITIAL_CENTER,
        zoom: INITIAL_ZOOM,
        pitch: 0,
        bearing: 0,
        duration: 420,
        easing: (t) => 1 - Math.pow(1 - t, 3),
        essential: true,
      });
    });
  }, []);

  return (
    <div
      className={cn(
        "fixed inset-0 h-dvh w-screen overflow-hidden overscroll-none bg-[#DCE6F2] select-none dark:bg-[#070B12]",
        className,
      )}
    >
      <div
        ref={containerRef}
        aria-label="trexaworld interactive global map"
        className="h-full w-full"
      />

      {/* GPU-promoted floating tooltip */}
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-30 min-w-[205px] rounded-2xl border border-black/[0.08] bg-white/[0.97] px-3 py-2 opacity-0 shadow-[0_12px_32px_rgba(0,0,0,0.12)] will-change-transform dark:border-white/[0.12] dark:bg-[#0D121B]/[0.96] dark:shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            <span ref={tooltipFlagRef} className="text-base leading-none" />
            <span
              ref={tooltipNameRef}
              className="text-[13px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]"
            />
          </div>
          <span
            ref={tooltipContinentRef}
            className="rounded-full border border-black/[0.08] bg-[#F5F5F7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#86868B] dark:border-white/[0.1] dark:bg-white/[0.08] dark:text-[#98989F]"
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-black/[0.06] pt-1.5 text-[11px] tabular-nums dark:border-white/[0.08]">
          <span
            ref={tooltipVotesRef}
            className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
          />
          <span className="inline-flex items-center gap-1.5 font-medium text-[#86868B] dark:text-[#98989F]">
            <span
              ref={tooltipRankDotRef}
              className="h-2 w-2 rounded-full bg-[#86868B]"
            />
            <span ref={tooltipRankTextRef}>Tap to Vote</span>
          </span>
        </div>
      </div>

      {/* Map zoom capsule (44x44px mobile touch targets, safe-area inset aware) */}
      <div
        role="group"
        aria-label="Map controls"
        className="fixed right-[calc(env(safe-area-inset-right)+0.75rem)] bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-20 flex flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white/[0.96] shadow-[0_8px_28px_rgba(0,0,0,0.08)] sm:right-[calc(env(safe-area-inset-right)+1rem)] sm:bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] lg:bottom-[calc(env(safe-area-inset-bottom)+2rem)] dark:border-white/[0.1] dark:bg-[#0D121B]/[0.96] dark:shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
      >
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in"
          title="Zoom in"
          className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#1D1D1F] transition-colors hover:bg-black/[0.04] active:bg-black/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08] dark:active:bg-white/[0.14]"
        >
          <Plus className="h-4.5 w-4.5" strokeWidth={2} />
        </button>
        <div className="h-px w-full bg-black/[0.08] dark:bg-white/[0.1]" />
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out"
          title="Zoom out"
          className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#1D1D1F] transition-colors hover:bg-black/[0.04] active:bg-black/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08] dark:active:bg-white/[0.14]"
        >
          <Minus className="h-4.5 w-4.5" strokeWidth={2} />
        </button>
        <div className="h-px w-full bg-black/[0.08] dark:bg-white/[0.1]" />
        <button
          type="button"
          onClick={handleResetWorldView}
          aria-label="Reset World View"
          title="Reset World View"
          className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#1D1D1F] transition-colors hover:bg-black/[0.04] active:bg-black/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08] dark:active:bg-white/[0.14]"
        >
          <Globe className="h-4.5 w-4.5" strokeWidth={1.85} />
        </button>
      </div>
    </div>
  );
}

export const WorldMap = memo(WorldMapComponent);
export default WorldMap;
