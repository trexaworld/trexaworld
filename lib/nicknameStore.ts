import fs from "node:fs/promises";
import path from "node:path";

import type { NextRequest } from "next/server";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { hashVisitorToken, readVisitorToken } from "@/lib/visitor";

const MAX_NEW_PER_NETWORK_PER_DAY = 100;

export type ClaimResult = "ok" | "taken" | "limit" | "unavailable";

interface LocalNickname {
  name: string;
  ownerKey: string;
}

const shared = globalThis as typeof globalThis & {
  __nicknames?: Promise<Record<string, LocalNickname>>;
};
const LOCAL_FILE = path.join(process.cwd(), ".data", "nicknames.json");

function getLocalNicknames(): Promise<Record<string, LocalNickname>> {
  shared.__nicknames ??= fs
    .readFile(LOCAL_FILE, "utf8")
    .then((raw) => JSON.parse(raw) as Record<string, LocalNickname>)
    .catch(() => ({}));
  return shared.__nicknames;
}

/** "Emir", "EMİR" and "e.m.i.r" are the same nickname. */
export function nicknameKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** The nickname this browser owns. Throws when the database cannot answer. */
export async function getNickname(request: NextRequest): Promise<string | null> {
  const token = readVisitorToken(request);
  if (!token) return null;
  const ownerKey = hashVisitorToken(token);

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("nicknames")
      .select("name")
      .eq("owner_key", ownerKey)
      .maybeSingle();
    if (error) throw new Error(`[nickname] ${error.message}`);
    return (data?.name as string | undefined) ?? null;
  }
  const nicknames = await getLocalNicknames();
  return (
    Object.values(nicknames).find((entry) => entry.ownerKey === ownerKey)?.name ??
    null
  );
}

/** First come, first served. Picking a new nickname frees the old one. */
export async function claimNickname(input: {
  name: string;
  ownerKey: string;
  networkKey: string;
}): Promise<ClaimResult> {
  const key = nicknameKey(input.name);
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase.rpc("claim_nickname", {
      p_name_key: key,
      p_name: input.name,
      p_owner_key: input.ownerKey,
      p_network_key: input.networkKey,
      p_daily_limit: MAX_NEW_PER_NETWORK_PER_DAY,
    });
    if (error) {
      console.error("[nickname] Claim failed:", error.message);
      return "unavailable";
    }
    return data as ClaimResult;
  }

  const nicknames = await getLocalNicknames();
  const holder = nicknames[key];
  if (holder && holder.ownerKey !== input.ownerKey) return "taken";
  for (const [other, entry] of Object.entries(nicknames)) {
    if (entry.ownerKey === input.ownerKey) delete nicknames[other];
  }
  nicknames[key] = { name: input.name, ownerKey: input.ownerKey };
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true }).catch(() => undefined);
  await fs.writeFile(LOCAL_FILE, JSON.stringify(nicknames)).catch(() => undefined);
  return "ok";
}
