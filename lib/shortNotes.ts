import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Small facts that expire, in the table of the waits, which cleans itself up.
 * Without a database they last as long as the server.
 */
const TABLE = "network_cooldowns";

interface Note {
  key: string;
  value: string;
  expiresAt: number;
}

const shared = globalThis as typeof globalThis & { __notes?: Map<string, Note> };
const local = (shared.__notes ??= new Map());

const check = (error: { message: string } | null) => {
  if (error) throw new Error(`[notes] ${error.message}`);
};

export async function writeNote(key: string, value: string, lastsMs: number) {
  const expiresAt = Date.now() + lastsMs;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    local.set(key, { key, value, expiresAt });
    return;
  }
  const { error } = await supabase.from(TABLE).upsert({
    voter_key: key,
    last_country_code: value,
    expires_at: new Date(expiresAt).toISOString(),
  });
  check(error);
}

/** Of many at the same instant, only one is told that it was first. */
export async function writeNoteOnce(
  key: string,
  value: string,
  lastsMs: number,
): Promise<boolean> {
  const now = Date.now();
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    if ((local.get(key)?.expiresAt ?? 0) > now) return false;
    local.set(key, { key, value, expiresAt: now + lastsMs });
    return true;
  }
  const old = await supabase
    .from(TABLE)
    .delete()
    .eq("voter_key", key)
    .lte("expires_at", new Date(now).toISOString());
  check(old.error);
  const { data, error } = await supabase
    .from(TABLE)
    .upsert(
      {
        voter_key: key,
        last_country_code: value,
        expires_at: new Date(now + lastsMs).toISOString(),
      },
      { onConflict: "voter_key", ignoreDuplicates: true },
    )
    .select("voter_key");
  check(error);
  return (data?.length ?? 0) > 0;
}

export async function readNotes(prefix: string): Promise<Note[]> {
  const now = Date.now();
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return [...local.values()].filter(
      ({ key, expiresAt }) => key.startsWith(prefix) && expiresAt > now,
    );
  }
  const { data, error } = await supabase
    .from(TABLE)
    .select("voter_key, last_country_code, expires_at")
    .like("voter_key", `${prefix}%`)
    .gt("expires_at", new Date(now).toISOString())
    .limit(100);
  check(error);
  return (data ?? []).map((row) => ({
    key: String(row.voter_key),
    value: String(row.last_country_code ?? ""),
    expiresAt: Date.parse(String(row.expires_at)),
  }));
}

/** The values of exactly these, by key. */
export async function readNotesOf(keys: readonly string[]): Promise<Map<string, string>> {
  const now = Date.now();
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return new Map(
      keys.flatMap((key) => {
        const note = local.get(key);
        return note && note.expiresAt > now ? [[key, note.value] as const] : [];
      }),
    );
  }
  const { data, error } = await supabase
    .from(TABLE)
    .select("voter_key, last_country_code")
    .in("voter_key", keys)
    .gt("expires_at", new Date(now).toISOString());
  check(error);
  return new Map(
    (data ?? []).map((row) => [String(row.voter_key), String(row.last_country_code ?? "")]),
  );
}

/** True for the one that got it. */
export async function takeNote(key: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return local.delete(key);
  const { data, error } = await supabase
    .from(TABLE)
    .delete()
    .eq("voter_key", key)
    .select("voter_key");
  check(error);
  return (data?.length ?? 0) > 0;
}
