import fs from "node:fs/promises";
import path from "node:path";

import type { NextRequest } from "next/server";

import { maskName } from "@/lib/maskName";
import {
  getFormerOwner,
  getOldNames,
  rememberOldName,
} from "@/lib/nicknameHistory";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { hashVisitorToken, readVisitorToken } from "@/lib/visitor";

const MAX_NEW_PER_NETWORK_PER_DAY = 100;
/** Providers hand addresses on, so a network does not hold a nickname forever. */
const NETWORK_HOLDS_MS = 30 * 24 * 60 * 60 * 1_000;

export type ClaimResult = "ok" | "taken" | "limit" | "network" | "unavailable";

export interface Player {
  name: string;
  ownerKey: string;
  /** Known only by the connection: another device made this nickname. */
  isShared?: boolean;
}

interface LocalNickname extends Player {
  networkKey?: string;
  createdAt?: number;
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

/**
 * Who this browser plays as: its own nickname, else the first one made on the
 * same network, so a phone and a computer at home are one player. Throws when
 * the database cannot answer.
 */
export async function getPlayer(request: NextRequest): Promise<Player | null> {
  const token = readVisitorToken(request);
  if (token) {
    const ownerKey = hashVisitorToken(token);
    const name = await getNicknameOf(ownerKey);
    if (name) return { name, ownerKey };
  }
  const { voterKey } = await detectNetworkIdentity(request);
  const player = await getPlayerOnNetwork(voterKey);
  return player && { ...player, isShared: true };
}

async function getPlayerOnNetwork(networkKey: string): Promise<Player | null> {
  const since = Date.now() - NETWORK_HOLDS_MS;
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("nicknames")
      .select("name, owner_key")
      .eq("network_key", networkKey)
      .gte("created_at", new Date(since).toISOString())
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`[nickname] ${error.message}`);
    return data
      ? { name: String(data.name), ownerKey: String(data.owner_key) }
      : null;
  }
  const [first] = Object.values(await getLocalNicknames())
    .filter((entry) => entry.networkKey === networkKey)
    .filter((entry) => (entry.createdAt ?? 0) >= since)
    .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  return first ? { name: first.name, ownerKey: first.ownerKey } : null;
}

async function getNicknameOf(ownerKey: string): Promise<string | null> {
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

/** Since when, and on which connection, somebody has their nickname. */
export async function getNicknameDetails(
  ownerKey: string,
): Promise<{ networkKey: string; createdAt: number } | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("nicknames")
      .select("network_key, created_at")
      .eq("owner_key", ownerKey)
      .maybeSingle();
    if (error) throw new Error(`[nickname] ${error.message}`);
    return data
      ? {
          networkKey: String(data.network_key),
          createdAt: Date.parse(String(data.created_at)),
        }
      : null;
  }
  const entry = Object.values(await getLocalNicknames()).find(
    (other) => other.ownerKey === ownerKey,
  );
  return entry
    ? { networkKey: entry.networkKey ?? "", createdAt: entry.createdAt ?? 0 }
    : null;
}

async function getOwnerOf(nameKey: string): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("nicknames")
      .select("owner_key")
      .eq("name_key", nameKey)
      .maybeSingle();
    if (error) throw new Error(`[nickname] ${error.message}`);
    return (data?.owner_key as string | undefined) ?? null;
  }
  return (await getLocalNicknames())[nameKey]?.ownerKey ?? null;
}

export interface OtherNames {
  /** What they are called now, when that is no longer the name asked about. */
  current: string | null;
  /** Newest first. */
  old: string[];
}

export async function getOtherNames(name: string): Promise<OtherNames> {
  const key = nicknameKey(name);
  const [holder, former] = await Promise.all([
    getOwnerOf(key),
    getFormerOwner(key),
  ]);
  const owner = holder ?? former;
  // One gave it up and another took it: no telling whose message it was.
  if (!owner || (holder && former && holder !== former)) {
    return { current: null, old: [] };
  }
  const [current, oldNames] = await Promise.all([
    getNicknameOf(owner),
    getOldNames(owner),
  ]);
  const seen = new Set([key, nicknameKey(current ?? "")]);
  const old = oldNames.filter((entry) => {
    const entryKey = nicknameKey(entry);
    if (seen.has(entryKey)) return false;
    seen.add(entryKey);
    return true;
  });
  return {
    current: current && nicknameKey(current) !== key ? maskName(current) : null,
    old: old.map(maskName),
  };
}

/**
 * First come, first served, and one per network. Picking a new nickname frees
 * the old one.
 */
export async function claimNickname(input: {
  name: string;
  ownerKey: string;
  networkKey: string;
}): Promise<ClaimResult> {
  let previous: string | null;
  try {
    const [name, neighbour] = await Promise.all([
      getNicknameOf(input.ownerKey),
      getPlayerOnNetwork(input.networkKey),
    ]);
    previous = name;
    if (!previous && neighbour) return "network";
  } catch (error) {
    console.error(error);
    return "unavailable";
  }
  const result = await saveNickname(input);
  if (result === "ok" && previous) {
    const previousKey = nicknameKey(previous);
    if (previousKey !== nicknameKey(input.name)) {
      await rememberOldName(input.ownerKey, previous, previousKey);
    }
  }
  return result;
}

async function saveNickname(input: {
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
  let kept = { networkKey: input.networkKey, createdAt: Date.now() };
  for (const [other, entry] of Object.entries(nicknames)) {
    if (entry.ownerKey !== input.ownerKey) continue;
    kept = {
      networkKey: entry.networkKey ?? kept.networkKey,
      createdAt: entry.createdAt ?? kept.createdAt,
    };
    delete nicknames[other];
  }
  nicknames[key] = { name: input.name, ownerKey: input.ownerKey, ...kept };
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true }).catch(() => undefined);
  await fs.writeFile(LOCAL_FILE, JSON.stringify(nicknames)).catch(() => undefined);
  return "ok";
}
