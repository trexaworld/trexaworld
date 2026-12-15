import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getServerEnv, publicEnv } from "@/lib/env";

let cachedAdminClient: SupabaseClient | null = null;
let cachedConfigSignature = "";

/**
 * Returns the server-side Supabase service_role client (bypasses RLS).
 * Returns `null` cleanly instead of crashing if environment variables are unset.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    return null;
  }

  const url = publicEnv.NEXT_PUBLIC_SUPABASE_URL.trim();
  const { SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();
  const serviceRoleKey = SUPABASE_SERVICE_ROLE_KEY.trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  const signature = `${url}|${serviceRoleKey}`;
  if (cachedAdminClient && cachedConfigSignature === signature) {
    return cachedAdminClient;
  }

  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedConfigSignature = signature;

  return cachedAdminClient;
}

export function isSupabaseAdminConfigured(): boolean {
  return getSupabaseAdmin() !== null;
}

/**
 * Returns a configured admin client for database write endpoints,
 * throwing a descriptive error if server credentials are missing.
 */
export function requireSupabaseAdmin(): SupabaseClient {
  const client = getSupabaseAdmin();
  if (!client) {
    throw new Error(
      "Supabase admin client is not configured (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
    );
  }
  return client;
}

export const supabaseAdmin = getSupabaseAdmin();
