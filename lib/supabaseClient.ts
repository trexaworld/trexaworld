"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { publicEnv } from "@/lib/env";

let browserSupabaseClient: SupabaseClient | null = null;

/**
 * Returns a singleton public Supabase browser client for isolated Realtime
 * subscriptions when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
 * are configured; otherwise returns null without initializing any socket.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") {
    return null;
  }

  const url = publicEnv.NEXT_PUBLIC_SUPABASE_URL.trim();
  const anonKey = publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim();
  if (!url || !anonKey) {
    return null;
  }

  if (!browserSupabaseClient) {
    browserSupabaseClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }

  return browserSupabaseClient;
}
