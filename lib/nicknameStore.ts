import fs from "node:fs/promises";
import path from "node:path";

import type { NextRequest } from "next/server";

import { maskName } from "@/lib/maskName";
import {
  getFormerOwner,
  getOldNames,
  rememberOldName,
} from "@/lib/nicknameHistory";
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
  return token ? getNicknameOf(hashVisitorToken(token)) : null;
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

/** First come, first served. Picking a new nickname frees the old one. */
export async function claimNickname(input: {
  name: string;
  ownerKey: string;
  networkKey: string;
}): Promise<ClaimResult> {
  const previous = await getNicknameOf(input.ownerKey).catch(() => null);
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
  for (const [other, entry] of Object.entries(nicknames)) {
    if (entry.ownerKey === input.ownerKey) delete nicknames[other];
  }
  nicknames[key] = { name: input.name, ownerKey: input.ownerKey };
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true }).catch(() => undefined);
  await fs.writeFile(LOCAL_FILE, JSON.stringify(nicknames)).catch(() => undefined);
  return "ok";
}
