export const COIN_RANGES = ["1D", "1W", "1M", "6M"] as const;
export type CoinRange = (typeof COIN_RANGES)[number];

export interface CoinStats {
  price: number;
  change24h: number | null;
  marketCap: number | null;
  volume24h: number | null;
  liquidity: number | null;
  buys24h: number | null;
  sells24h: number | null;
  updatedAt: number;
}

/** [unix seconds, price in dollars], oldest first. Null when unavailable. */
export type CoinPoint = readonly [number, number];
export type CoinCharts = Record<CoinRange, CoinPoint[] | null>;

/** Four meaningful digits, however many zeros come first. */
export function formatPrice(price: number): string {
  if (!(price > 0)) return "$0";
  const decimals = price >= 1 ? 2 : Math.min(12, 3 - Math.floor(Math.log10(price)));
  return `$${price.toFixed(decimals)}`;
}

export function formatChange(percent: number): string {
  const digits = Math.abs(percent) >= 100 ? 0 : 1;
  return `${percent > 0 ? "+" : ""}${percent.toFixed(digits)}%`;
}
