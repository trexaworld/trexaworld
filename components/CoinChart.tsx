"use client";

import { memo, useMemo, useState, type PointerEvent } from "react";

import {
  COIN_RANGES,
  formatChange,
  formatPrice,
  type CoinCharts,
  type CoinPoint,
  type CoinRange,
  type CoinStats,
} from "@/lib/coin";
import { cn } from "@/lib/utils";
import { useT } from "@/components/LanguageProvider";

const WIDTH = 1_000;
const HEIGHT = 420;
const INSET = 14;

const RANGE_LABEL: Record<CoinRange, string> = {
  "1D": "Past day",
  "1W": "Past week",
  "1M": "Past month",
  "6M": "Past 6 months",
};

function formatMoment(language: string, seconds: number, range: CoinRange): string {
  return new Date(seconds * 1_000).toLocaleString(language, {
    month: "short",
    day: "numeric",
    ...(range === "6M" ? {} : { hour: "numeric", minute: "2-digit" }),
  });
}

/** Price and chart, read like the Stocks app: drag across it to look back. */
function CoinChartComponent({
  charts,
  stats,
}: {
  charts: CoinCharts | null;
  stats: CoinStats | null;
}) {
  const t = useT();
  const [range, setRange] = useState<CoinRange>("1D");
  const [touched, setTouched] = useState<number | null>(null);

  const candles = charts?.[range] ?? null;
  const points = useMemo<readonly CoinPoint[] | null>(() => {
    if (!candles) return null;
    if (!stats) return candles;
    // The live price ends the line, so the chart and the number always agree.
    const now = Math.floor(stats.updatedAt / 1_000);
    const last = candles.at(-1);
    return last && now > last[0]
      ? [...candles, [now, stats.price] as const]
      : candles;
  }, [candles, stats]);

  const shape = useMemo(() => {
    if (!points || points.length < 2) return null;
    const prices = points.map(([, price]) => price);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const start = points[0]![0];
    const span = points.at(-1)![0] - start || 1;
    const xy = points.map(([time, price]): [number, number] => [
      ((time - start) / span) * WIDTH,
      high === low
        ? HEIGHT / 2
        : INSET + (1 - (price - low) / (high - low)) * (HEIGHT - 2 * INSET),
    ]);
    const line = `M${xy.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
    return { xy, line, area: `${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`, low, high };
  }, [points]);

  const index =
    touched === null || !points ? null : Math.min(touched, points.length - 1);
  const first = points?.[0]?.[1];
  const shown =
    index === null ? (stats?.price ?? points?.at(-1)?.[1]) : points?.[index]?.[1];
  // DexScreener's own 24-hour figure when it is what the visitor is looking at.
  const change =
    range === "1D" && index === null && stats?.change24h != null
      ? stats.change24h
      : first && shown
        ? (shown / first - 1) * 100
        : null;
  const isUp = (change ?? 0) >= 0;
  const marker = index === null ? null : shape?.xy[index];

  const handlePointer = (event: PointerEvent<HTMLDivElement>) => {
    if (!shape) return;
    if (event.pointerType === "touch" && event.type === "pointerdown") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    let nearest = 0;
    shape.xy.forEach(([px], i) => {
      if (Math.abs(px - x) < Math.abs(shape.xy[nearest]![0] - x)) nearest = i;
    });
    setTouched(nearest);
  };
  const release = () => setTouched(null);

  return (
    <div className={isUp ? "text-up" : "text-down"}>
      <p className="board text-[52px] leading-none text-ink">
        {shown ? formatPrice(shown) : "\u2013"}
      </p>
      <p className="mt-2 h-5 text-[15px] font-semibold tabular-nums">
        {change === null ? null : <bdi dir="ltr">{formatChange(change)}</bdi>}{" "}
        <span className="font-normal text-sub">
          {index !== null && points
            ? formatMoment(t.language, points[index]![0], range)
            : t(RANGE_LABEL[range])}
        </span>
      </p>

      <div
        className="relative -mx-5 mt-4 h-44 low:mt-2 low:h-28 cursor-crosshair touch-pan-y select-none"
        onPointerDown={handlePointer}
        onPointerMove={handlePointer}
        onPointerUp={(event) => event.pointerType === "touch" && release()}
        onPointerCancel={release}
        onPointerLeave={release}
      >
        {shape ? (
          <>
            <svg
              key={range}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={t("Price, {range}: low {low}, high {high}", {
                range: t(RANGE_LABEL[range]),
                low: formatPrice(shape.low),
                high: formatPrice(shape.high),
              })}
              className="chart-in absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="coin-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={shape.area} fill="url(#coin-area)" />
              <path
                d={shape.line}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {marker ? (
              <div
                aria-hidden="true"
                className="absolute inset-y-0 w-px bg-ink/25"
                style={{ left: `${(marker[0] / WIDTH) * 100}%` }}
              >
                <span
                  className="absolute -left-[6px] h-[13px] w-[13px] -translate-y-1/2 rounded-full border-[2.5px] border-cell bg-current"
                  style={{ top: `${(marker[1] / HEIGHT) * 100}%` }}
                />
              </div>
            ) : null}
          </>
        ) : charts ? (
          <p className="flex h-full items-center justify-center text-[15px] text-sub">
            {t("The chart is unavailable right now.")}
          </p>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-4 rounded-full bg-fill p-1">
        {COIN_RANGES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={range === option}
            onClick={() => {
              setRange(option);
              release();
            }}
            className={cn(
              "press h-9 rounded-full text-[13px] font-semibold",
              range === option ? "bg-panel text-ink shadow-sm dark:bg-fill-strong" : "text-sub",
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

export const CoinChart = memo(CoinChartComponent);
