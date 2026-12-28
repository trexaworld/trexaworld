import { z } from "zod";

import { COIN_ADDRESS, COIN_POOL } from "@/lib/brand";
import type { CoinCharts, CoinRange, CoinStats } from "@/lib/coin";
import { safeCache } from "@/lib/redis";

const FETCH_TIMEOUT_MS = 6_000;
/** How long the last real answer may stand in while a source is down. */
const STALE_SECONDS = 6 * 60 * 60;
const STATS_FRESH_MS = 10_000;

const CANDLES: Record<CoinRange, { path: string; freshMs: number }> = {
  "1D": { path: "minute?aggregate=15&limit=96", freshMs: 2 * 60_000 },
  "1W": { path: "hour?aggregate=1&limit=168", freshMs: 10 * 60_000 },
  "1M": { path: "hour?aggregate=4&limit=180", freshMs: 30 * 60_000 },
  "6M": { path: "day?aggregate=1&limit=180", freshMs: 60 * 60_000 },
};

const amount = z.coerce.number().finite().nonnegative();
const pairsSchema = z.array(
  z.object({
    pairAddress: z.string(),
    baseToken: z.object({ address: z.string() }),
    priceUsd: amount.nullish(),
    marketCap: amount.nullish(),
    volume: z.object({ h24: amount.nullish() }).nullish(),
    liquidity: z.object({ usd: amount.nullish() }).nullish(),
    txns: z
      .object({ h24: z.object({ buys: amount, sells: amount }).nullish() })
      .nullish(),
    priceChange: z.object({ h24: z.number().nullish() }).nullish(),
  }),
);
const candlesSchema = z.object({
  data: z.object({
    attributes: z.object({
      ohlcv_list: z.array(z.array(z.number()).min(5)),
    }),
  }),
});

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${new URL(url).host}: ${response.status}`);
  return response.json();
}

interface Entry<T> {
  value: T;
  fetchedAt: number;
}

const inflight = new Map<string, Promise<unknown>>();

/**
 * One upstream request at a time per key, shared by every visitor. If a source
 * fails, the last real value is returned; nothing is ever made up.
 */
async function cached<T>(
  key: string,
  freshMs: number,
  load: () => Promise<T>,
): Promise<T | null> {
  const entry = await safeCache.get<Entry<T>>(key);
  if (entry && Date.now() - entry.fetchedAt < freshMs) return entry.value;

  const running = inflight.get(key) as Promise<T | null> | undefined;
  if (running) return running;

  const task = load()
    .then(async (value) => {
      await safeCache.set(key, { value, fetchedAt: Date.now() }, STALE_SECONDS);
      return value;
    })
    .catch((error: unknown) => {
      console.error("[coin]", error instanceof Error ? error.message : error);
      return entry?.value ?? null;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, task);
  return task;
}

export function getCoinStats(): Promise<CoinStats | null> {
  return cached("coin:stats:v1", STATS_FRESH_MS, async () => {
    const pairs = pairsSchema.parse(
      await getJson(
        `https://api.dexscreener.com/latest/dex/pairs/solana/${COIN_POOL}`,
      ).then((data) => (data as { pairs?: unknown }).pairs ?? []),
    );
    const pair = pairs.find((entry) => entry.baseToken.address === COIN_ADDRESS);
    if (!pair?.priceUsd) throw new Error("dexscreener: no price");
    return {
      price: pair.priceUsd,
      change24h: pair.priceChange?.h24 ?? null,
      marketCap: pair.marketCap ?? null,
      volume24h: pair.volume?.h24 ?? null,
      liquidity: pair.liquidity?.usd ?? null,
      buys24h: pair.txns?.h24?.buys ?? null,
      sells24h: pair.txns?.h24?.sells ?? null,
      updatedAt: Date.now(),
    };
  });
}

export async function getCoinCharts(): Promise<CoinCharts> {
  const entries = await Promise.all(
    (Object.keys(CANDLES) as CoinRange[]).map(async (range) => {
      const { path, freshMs } = CANDLES[range];
      const points = await cached(`coin:chart:v1:${range}`, freshMs, async () => {
        const { data } = candlesSchema.parse(
          await getJson(
            `https://api.geckoterminal.com/api/v2/networks/solana/pools/${COIN_POOL}/ohlcv/${path}&currency=usd&include_empty_intervals=true`,
          ),
        );
        // Newest first upstream; index 0 is the time, 4 the closing price.
        const closes = data.attributes.ohlcv_list
          .map((row): [number, number] => [row[0] ?? 0, row[4] ?? 0])
          .filter(([time, price]) => time > 0 && price > 0)
          .sort((a, b) => a[0] - b[0]);
        if (closes.length < 2) throw new Error(`geckoterminal: empty ${range}`);
        return closes;
      });
      return [range, points] as const;
    }),
  );
  return Object.fromEntries(entries) as CoinCharts;
}
