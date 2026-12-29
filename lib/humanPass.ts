import crypto from "node:crypto";

import type { NextRequest, NextResponse } from "next/server";

import { getServerEnv } from "@/lib/env";

/**
 * Whether a person plays, as Cloudflare Turnstile sees it. A passed check is
 * good for a while, on the connection it was made on. Off without the secret.
 */
const COOKIE = "ms_human";
const LASTS_SECONDS = 30 * 60;
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 5_000;

const getSecret = () => getServerEnv().TURNSTILE_SECRET_KEY;

function sign(connection: string, expiresAt: number): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`human:${connection}:${expiresAt}`)
    .digest("base64url");
}

export function hasHumanPass(request: NextRequest, connection: string): boolean {
  if (!getSecret()) return true;
  const [until = "", signature = ""] = (request.cookies.get(COOKIE)?.value ?? "").split(".");
  const expiresAt = Number(until);
  if (!(expiresAt > Date.now())) return false;
  const expected = Buffer.from(sign(connection, expiresAt));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export function giveHumanPass(response: NextResponse, connection: string) {
  const expiresAt = Date.now() + LASTS_SECONDS * 1_000;
  response.cookies.set(COOKIE, `${expiresAt}.${sign(connection, expiresAt)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: LASTS_SECONDS,
  });
}

/** Asks Cloudflare about an answer from the page. Each one works once. */
export async function isHumanAnswer(token: string): Promise<boolean> {
  if (!getSecret()) return true;
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: getSecret(), response: token }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    const result = (await response.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };
    if (result.success) return true;
    // A mistyped secret or an outage must not lock every player out.
    const isOurFault = (result["error-codes"] ?? []).some((code) =>
      /-input-secret$|^internal-error$/.test(code),
    );
    if (isOurFault) console.error("[human] Check is broken:", result["error-codes"]);
    return isOurFault;
  } catch (error) {
    console.error("[human] Check unreachable:", error);
    return true;
  }
}
