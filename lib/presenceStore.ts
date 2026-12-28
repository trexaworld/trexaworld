import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/** Pages report every 40 seconds; one missed report is still online. */
export const ONLINE_SECONDS = 60;

// Without Supabase there is one server, so memory is enough.
const shared = globalThis as typeof globalThis & {
  __visitors?: Map<string, number>;
};
const localVisitors = (shared.__visitors ??= new Map());

export function countLocalVisitors(): number {
  const cutoff = Date.now() - ONLINE_SECONDS * 1_000;
  for (const [id, seenAt] of localVisitors) {
    if (seenAt < cutoff) localVisitors.delete(id);
  }
  return localVisitors.size;
}

export async function touchVisitor(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    localVisitors.set(id, Date.now());
    return;
  }
  const { error } = await supabase.rpc("touch_visitor", { p_visitor_id: id });
  if (error) console.error("[presence] Heartbeat failed:", error.message);
}

/** The visitor closed the page. */
export async function removeVisitor(id: string): Promise<void> {
  localVisitors.delete(id);
  await getSupabaseAdmin()?.from("online_visitors").delete().eq("visitor_id", id);
}
