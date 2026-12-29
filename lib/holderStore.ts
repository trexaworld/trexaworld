import fs from "node:fs/promises";
import path from "node:path";
import { after } from "next/server";

import { getCoinStats } from "@/lib/coinStore";
import { HOLDER_MIN_USD, type Holding } from "@/lib/holder";
import { countCoins } from "@/lib/solana";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/** Whoever sells is found out within minutes, without slowing an attack. */
const RECHECK_MS = 5 * 60_000;
/** Too old to trust even once, so this time the attack waits for the answer. */
const TOO_OLD_MS = 60 * 60_000;
const PRICE_CACHE_MS = 30_000;

interface HolderRow {
  ownerKey: string;
  wallet: string;
  tokens: number;
  checkedAt: number;
}

// ---------------------------------------------------------------------------
// Storage. A wallet works for one nickname: the last one it signed for.
// ---------------------------------------------------------------------------

const shared = globalThis as typeof globalThis & {
  __holders?: Promise<HolderRow[]>;
};
const LOCAL_FILE = path.join(process.cwd(), ".data", "holders.json");

function getLocalHolders(): Promise<HolderRow[]> {
  shared.__holders ??= fs
    .readFile(LOCAL_FILE, "utf8")
    .then((raw) => JSON.parse(raw) as HolderRow[])
    .catch(() => []);
  return shared.__holders;
}

async function setLocalHolders(rows: HolderRow[]) {
  shared.__holders = Promise.resolve(rows);
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true }).catch(() => undefined);
  await fs.writeFile(LOCAL_FILE, JSON.stringify(rows)).catch(() => undefined);
}

async function readHolder(ownerKey: string): Promise<HolderRow | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return (
      (await getLocalHolders()).find((row) => row.ownerKey === ownerKey) ?? null
    );
  }
  const { data, error } = await supabase
    .from("holders")
    .select("wallet, tokens, checked_at")
    .eq("owner_key", ownerKey)
    .maybeSingle();
  if (error) throw new Error(`[holder] ${error.message}`);
  return (
    data && {
      ownerKey,
      wallet: String(data.wallet),
      tokens: Number(data.tokens),
      checkedAt: Date.parse(String(data.checked_at)),
    }
  );
}

async function saveHolder(row: HolderRow): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const others = (await getLocalHolders()).filter(
      ({ ownerKey, wallet }) => ownerKey !== row.ownerKey && wallet !== row.wallet,
    );
    return setLocalHolders([...others, row]);
  }
  const moved = await supabase
    .from("holders")
    .delete()
    .eq("wallet", row.wallet)
    .neq("owner_key", row.ownerKey);
  if (moved.error) throw new Error(`[holder] ${moved.error.message}`);
  const { error } = await supabase.from("holders").upsert({
    owner_key: row.ownerKey,
    wallet: row.wallet,
    tokens: row.tokens,
    checked_at: new Date(row.checkedAt).toISOString(),
  });
  if (error) throw new Error(`[holder] ${error.message}`);
}

/** Only while the same wallet is still linked: it may just have been removed. */
async function updateTokens(row: HolderRow): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return setLocalHolders(
      (await getLocalHolders()).map((entry) =>
        entry.ownerKey === row.ownerKey && entry.wallet === row.wallet ? row : entry,
      ),
    );
  }
  const { error } = await supabase
    .from("holders")
    .update({ tokens: row.tokens, checked_at: new Date(row.checkedAt).toISOString() })
    .eq("owner_key", row.ownerKey)
    .eq("wallet", row.wallet);
  if (error) throw new Error(`[holder] ${error.message}`);
}

export async function unlinkWallet(ownerKey: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return setLocalHolders(
      (await getLocalHolders()).filter((row) => row.ownerKey !== ownerKey),
    );
  }
  const { error } = await supabase.from("holders").delete().eq("owner_key", ownerKey);
  if (error) throw new Error(`[holder] ${error.message}`);
}

// ---------------------------------------------------------------------------
// What a wallet is worth
// ---------------------------------------------------------------------------

let price = { usd: 0, expiresAt: 0 };

async function getPrice(): Promise<number> {
  if (price.expiresAt > Date.now()) return price.usd;
  const stats = await getCoinStats();
  if (!stats) throw new Error("[holder] No price");
  price = { usd: stats.price, expiresAt: Date.now() + PRICE_CACHE_MS };
  return price.usd;
}

async function recheck(row: HolderRow): Promise<HolderRow> {
  const next = {
    ...row,
    tokens: await countCoins(row.wallet),
    checkedAt: Date.now(),
  };
  await updateTokens(next);
  return next;
}

function describe({ wallet, tokens }: HolderRow, priceUsd: number): Holding {
  const usd = tokens * priceUsd;
  return {
    wallet: `${wallet.slice(0, 4)}…${wallet.slice(-4)}`,
    usd,
    isHolder: usd >= HOLDER_MIN_USD,
    missingTokens: Math.max(0, Math.ceil(HOLDER_MIN_USD / priceUsd - tokens)),
  };
}

/** For the visitor's own screen, so always counted afresh. */
export async function getHolding(ownerKey: string): Promise<Holding | null> {
  const row = await readHolder(ownerKey);
  if (!row) return null;
  const [fresh, priceUsd] = await Promise.all([recheck(row), getPrice()]);
  return describe(fresh, priceUsd);
}

/**
 * Whether the player's wallet holds enough at this moment's price. Any trouble
 * finding out means the usual wait; it never stops an attack.
 */
export async function isHolder(ownerKey: string): Promise<boolean> {
  try {
    let row = await readHolder(ownerKey);
    if (!row) return false;
    const age = Date.now() - row.checkedAt;
    if (age > TOO_OLD_MS) {
      row = await recheck(row);
    } else if (age > RECHECK_MS) {
      const old = row;
      after(() => recheck(old).catch((error: unknown) => console.error(error)));
    }
    return describe(row, await getPrice()).isHolder;
  } catch (error) {
    console.error(error);
    return false;
  }
}

/**
 * Only for a wallet whose signature was checked. One that holds too little is
 * kept as well: it counts from the moment it is worth enough.
 */
export async function linkWallet(
  ownerKey: string,
  wallet: string,
): Promise<Holding> {
  const [tokens, priceUsd] = await Promise.all([countCoins(wallet), getPrice()]);
  const row = { ownerKey, wallet, tokens, checkedAt: Date.now() };
  await saveHolder(row);
  return describe(row, priceUsd);
}
