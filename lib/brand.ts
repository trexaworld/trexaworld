export const BRAND_NAME = "Misanthropic";
export const BRAND_TAGLINE = "The Global Complaint Department";
export const BRAND_DESCRIPTION =
  "Countries are at war. Pick yours, attack another, win the hour. Then ask Misanthropic for help and get officially refused.";
export const X_HANDLE = "misanthropicpf";
export const X_URL = `https://x.com/${X_HANDLE}`;

export const COIN_TICKER = "$MISANTHROPIC";
export const COIN_TAGLINE = "Anthropic is Misanthropic";
/** Solana mint address. */
export const COIN_ADDRESS = "AWQSXRxiNUGLj9moJMFhq2axqwu6Dqerp16ftj4FjLyG";
/** The coin's PumpSwap pool, where its price comes from. */
export const COIN_POOL = "BSjw4Nhx3KYr5m3NL12RcPFmtyBnBa5ncMw2PazSTeVv";
export const COIN_BUY_URL = `https://pump.fun/coin/${COIN_ADDRESS}`;
export const COIN_CHART_URL = `https://dexscreener.com/solana/${COIN_POOL}`;

/** Public: names our bot check at Cloudflare. The other half stays on the server. */
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAHIf19-aiIcKjF7t";

/** The post people comment on for a faster attack. Another post: change these two. */
export const POST_ID = "2139088224987545653";
export const POST_TEXT = "anthropic’s dario → misanthropic’s dario with the filter turned off";
export const POST_URL = `${X_URL}/status/${POST_ID}`;
