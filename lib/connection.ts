import crypto from "node:crypto";

import { getSuggestedWords } from "@/lib/suggestName";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Who plays on which internet connection. Kept in the database, in the table of
 * the waits: every server has to agree, or each would let somebody else in.
 */
const TABLE = "network_cooldowns";
const HELD_MS = 60 * 60 * 1_000;
/** Players on connections side by side that may play in that time. */
const MAX_PER_AREA = 12;
/** Nicknames that only differ behind their first letters and a number. */
const MAX_NAMESAKES = 3;
const MAX_NEW_PER_AREA = 12;
/** Players with the very same browser on a Linux desktop: for one country, and for all. */
const MAX_SAME_MACHINE = 3;
const MAX_SAME_MACHINE_ANYWHERE = 5;
/** In place of the owner, for a connection that was one too many. */
const CROWDED = "crowded";

/** What this server knows already, so hammering the site costs no query. */
const REMEMBERED_MS = 60_000;
const MAX_REMEMBERED = 5_000;
const remembered = new Map<string, { holder: string; until: number }>();

function remember(key: string, holder: string, ms = REMEMBERED_MS) {
  if (remembered.size >= MAX_REMEMBERED) remembered.clear();
  remembered.set(key, { holder, until: Date.now() + ms });
}

function recall(key: string): string | null {
  const entry = remembered.get(key);
  return entry && entry.until > Date.now() ? entry.holder : null;
}

const inAnHour = () => new Date(Date.now() + HELD_MS).toISOString();

/** The first to ask has the connection for an hour. Says who that is. */
async function hold(key: string, owner: string) {
  const known = recall(key);
  if (known) return { holder: known, isNew: false };
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    remember(key, owner, HELD_MS);
    return { holder: owner, isNew: true };
  }
  const table = () => supabase.from(TABLE);
  const old = await table()
    .delete()
    .eq("voter_key", key)
    .lte("expires_at", new Date().toISOString());
  if (old.error) throw new Error(old.error.message);
  // Only one of many at the same instant gets its row in.
  const mine = await table()
    .upsert(
      { voter_key: key, last_country_code: owner, expires_at: inAnHour() },
      { onConflict: "voter_key", ignoreDuplicates: true },
    )
    .select("voter_key");
  if (mine.error) throw new Error(mine.error.message);
  const isNew = mine.data.length > 0;
  let holder = owner;
  if (!isNew) {
    const { data, error } = await table()
      .select("last_country_code")
      .eq("voter_key", key)
      .maybeSingle();
    if (error) throw new Error(error.message);
    holder = (data?.last_country_code as string | undefined) ?? owner;
  }
  remember(key, holder);
  return { holder, isNew };
}

async function turnAway(key: string) {
  remember(key, CROWDED);
  const { error } =
    (await getSupabaseAdmin()
      ?.from(TABLE)
      .update({ last_country_code: CROWDED })
      .eq("voter_key", key)) ?? {};
  if (error) throw new Error(error.message);
}

/** Adds one to a group and says how many it had within the hour. */
async function countIn(group: string, member: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    remember(`${group}:${member}`, "", HELD_MS);
    return [...remembered.keys()].filter((key) => key.startsWith(`${group}:`)).length;
  }
  const added = await supabase
    .from(TABLE)
    .upsert({ voter_key: `${group}:${member}`, expires_at: inAnHour() });
  if (added.error) throw new Error(added.error.message);
  const { count, error } = await supabase
    .from(TABLE)
    .select("voter_key", { count: "exact", head: true })
    .like("voter_key", `${group}:%`)
    .gt("expires_at", new Date().toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * "TragDate12" and "TragD760" are likely the same somebody. The names the site
 * suggests share their first word with many strangers, so there it takes both.
 */
function getSeries(name: string): string | null {
  const suggested = getSuggestedWords(name);
  if (suggested) return suggested;
  const letters = name.toLowerCase().match(/^\p{L}{4}/u)?.[0];
  return letters && /\d/.test(name) ? letters : null;
}

/**
 * Whose turn an attack from this connection uses: that of the first to play on
 * it within the hour. Other nicknames there share it, so they bring no second
 * turn, and nobody gets a crowd from many addresses or numbered nicknames.
 * Players are counted, not addresses: a phone gets a new one all the time, and
 * whoever plays on many still has one turn.
 */
export async function checkConnection(
  player: { name: string; ownerKey: string },
  { voterKey, areaKey }: { voterKey: string; areaKey: string },
): Promise<{ turnOf: string } | "crowded"> {
  const key = `line:${voterKey}`;
  const { holder, isNew } = await hold(key, player.ownerKey);
  if (holder === CROWDED) return "crowded";
  if (!isNew) return { turnOf: holder };
  const series = getSeries(player.name);
  const [neighbours, namesakes] = await Promise.all([
    countIn(`area:${areaKey}`, player.ownerKey),
    series ? countIn(`series:${series}`, player.ownerKey) : 0,
  ]);
  if (neighbours <= MAX_PER_AREA && namesakes <= MAX_NAMESAKES) {
    return { turnOf: holder };
  }
  console.warn(`[crowded] ${neighbours} around, ${namesakes} with such a name`);
  await turnAway(key);
  return "crowded";
}

/**
 * A machine that hops between rented home connections still has one browser.
 * Hardly any player sits at a Linux desktop, so several with the same version
 * are one machine: then none of them plays.
 */
export async function isOneMachine(
  userAgent: string | null,
  countryCode: string,
  ownerKey: string,
): Promise<boolean> {
  if (!userAgent || !/X11;.*Linux/.test(userAgent)) return false;
  const count = (seed: string) => {
    const machine = crypto.createHash("sha256").update(seed).digest("hex").slice(0, 24);
    return countIn(`machine:${machine}`, ownerKey);
  };
  const [here, anywhere] = await Promise.all([
    count(`${userAgent}|${countryCode}`),
    count(userAgent),
  ]);
  const isOne = here > MAX_SAME_MACHINE || anywhere > MAX_SAME_MACHINE_ANYWHERE;
  if (isOne) console.warn(`[crowded] ${here} with one browser for ${countryCode}, ${anywhere} in all`);
  return isOne;
}

/** Whether somebody new may still get a nickname around here. */
export async function mayJoin(areaKey: string, ownerKey: string): Promise<boolean> {
  return (await countIn(`new:${areaKey}`, ownerKey)) <= MAX_NEW_PER_AREA;
}
