import crypto from "node:crypto";

import type { NextRequest, NextResponse } from "next/server";

import { getServerEnv } from "@/lib/env";

const COOKIE = "ms_visitor";
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Nicknames belong to a browser, not a network, so housemates can each have
 * one. The random token stays in an httpOnly cookie; only its hash is stored.
 */
export function hashVisitorToken(token: string): string {
  return crypto
    .createHmac("sha256", getServerEnv().DNS_HASH_SECRET || "misanthropic-local")
    .update(`visitor:${token}`)
    .digest("hex");
}

export function readVisitorToken(request: NextRequest): string | null {
  const token = request.cookies.get(COOKIE)?.value ?? "";
  return TOKEN.test(token) ? token : null;
}

export function createVisitorToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function writeVisitorToken(response: NextResponse, token: string) {
  response.cookies.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // A phone on the same Wi-Fi tests over plain http.
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}
