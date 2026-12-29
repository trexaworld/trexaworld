import { z } from "zod";

const DEFAULT_APP_NAME = "Misanthropic";

function optionalUrlSchema() {
  return z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.union([z.literal(""), z.string().url()]),
  );
}

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.string(),
  ),
  NEXT_PUBLIC_SUPABASE_URL: optionalUrlSchema(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().default(""),
});

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().default(""),
  UPSTASH_REDIS_REST_URL: optionalUrlSchema(),
  UPSTASH_REDIS_REST_TOKEN: z.string().trim().default(""),
  DNS_HASH_SECRET: z.string().trim().default(""),
  MODERATOR_TOKEN: z.string().trim().default(""),
  TURNSTILE_SECRET_KEY: z.string().trim().default(""),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

function getRawPublicEnvInput() {
  return {
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME ?? DEFAULT_APP_NAME,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  };
}

function getRawServerEnvInput() {
  return {
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL ?? "",
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
    DNS_HASH_SECRET: process.env.DNS_HASH_SECRET ?? "",
    MODERATOR_TOKEN: process.env.MODERATOR_TOKEN ?? "",
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY ?? "",
  };
}

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse(getRawPublicEnvInput());
  if (parsed.success) {
    return {
      ...parsed.data,
      NEXT_PUBLIC_APP_NAME:
        parsed.data.NEXT_PUBLIC_APP_NAME || DEFAULT_APP_NAME,
    };
  }
  return {
    NEXT_PUBLIC_APP_NAME: DEFAULT_APP_NAME,
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  };
}

export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse(getRawServerEnvInput());
  if (parsed.success) {
    return parsed.data;
  }
  return {
    SUPABASE_SERVICE_ROLE_KEY: "",
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    DNS_HASH_SECRET: "",
    MODERATOR_TOKEN: "",
    TURNSTILE_SECRET_KEY: "",
  };
}

export const publicEnv = getPublicEnv();
export const env = publicEnv;
