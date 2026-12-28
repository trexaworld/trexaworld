"use client";

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

// Read directly: importing lib/env would ship its validator to every visitor.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

let clientPromise: Promise<SupabaseClient> | null = null;

/** Loaded after first paint, because the library is larger than the site. */
function loadClient(): Promise<SupabaseClient> {
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: { params: { eventsPerSecond: 10 } },
    }),
  );
  return clientPromise;
}

/**
 * Streams new rows of a public table. Without Supabase settings it does
 * nothing and callers keep polling. Returns an unsubscribe function.
 */
export function subscribeToInserts({
  channelName,
  table,
  onRow,
  onStatus,
}: {
  channelName: string;
  table: string;
  onRow: (row: Record<string, unknown>) => void;
  onStatus: (isLive: boolean) => void;
}): () => void {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return () => undefined;
  let cancelled = false;
  let cleanUp: (() => void) | null = null;

  loadClient()
    .then((client) => {
      if (cancelled) return;
      const channel: RealtimeChannel = client
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table },
          (payload) => onRow(payload.new),
        )
        .subscribe((status) => {
          if (!cancelled) onStatus(status === "SUBSCRIBED");
        });
      cleanUp = () => void client.removeChannel(channel);
    })
    .catch(() => {
      clientPromise = null; // Offline: polling carries on, retry next time.
    });

  return () => {
    cancelled = true;
    cleanUp?.();
  };
}
