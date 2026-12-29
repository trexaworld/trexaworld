import crypto from "node:crypto";
import dns from "node:dns";
import type { NextRequest } from "next/server";

import { isBehindCloudflare } from "@/lib/cloudflare";
import { getServerEnv } from "@/lib/env";

const REVERSE_DNS_TIMEOUT_MS = 180;
const REVERSE_DNS_CACHE_TTL_MS = 15 * 60 * 1_000;
const MAX_DNS_CACHE_ENTRIES = 5_000;

interface CachedDnsEntry {
  hostname: string | null;
  expiresAt: number;
}

const reverseDnsCache = new Map<string, CachedDnsEntry>();

export interface NetworkVoterIdentity {
  /** Stable HMAC-SHA256 key derived from the normalized client network/DNS identity */
  voterKey: string;
  /** The same for the addresses around it. */
  areaKey: string;
  /** Short hash tag shown cleanly in UI (e.g. "DNS-7F2A") */
  shortTag: string;
  /** Human-readable privacy-masked DNS / network label */
  dnsLabel: string;
  /** Reverse DNS PTR hostname if resolved */
  resolvedHost: string | null;
  /** Privacy-masked IP string */
  maskedIp: string;
}

function getHmacSecret(): string {
  const configured = getServerEnv().DNS_HASH_SECRET;
  if (configured) return configured;
  return "world-throne-dns-salt-v1";
}

function normalizeClientIp(rawIp: string): string {
  let cleaned = rawIp.trim().replace(/^"|"$/g, "");
  if (!cleaned) return "127.0.0.1";

  // Strip IPv4:port format
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(cleaned)) {
    cleaned = cleaned.split(":")[0] ?? cleaned;
  }

  // Strip brackets on IPv6 ([::1]:port)
  if (cleaned.startsWith("[")) {
    const endBracket = cleaned.indexOf("]");
    if (endBracket > 1) {
      cleaned = cleaned.slice(1, endBracket);
    }
  }

  // Strip IPv6-mapped IPv4 prefix
  if (cleaned.startsWith("::ffff:")) {
    cleaned = cleaned.slice(7);
  }

  if (cleaned === "::1") {
    return "127.0.0.1";
  }

  return cleaned;
}

function parseRfcForwardedFor(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/for=([^;,\s]+)/i);
  return match?.[1] ? match[1] : null;
}

function extractClientIp(request: NextRequest): string {
  const candidates = [
    // Through Cloudflare, Vercel only sees Cloudflare's address: without this
    // strangers would share one turn.
    isBehindCloudflare(request.headers)
      ? request.headers.get("cf-connecting-ip")
      : null,
    // Vercel sets these two itself; visitors could send the others.
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0],
    request.headers.get("x-real-ip"),
    request.headers.get("cf-connecting-ip"),
    request.headers.get("true-client-ip"),
    request.headers.get("x-client-ip"),
    request.headers.get("x-forwarded-for")?.split(",")[0],
    parseRfcForwardedFor(request.headers.get("forwarded")),
  ];

  for (const candidate of candidates) {
    if (candidate && candidate.trim() !== "") {
      return normalizeClientIp(candidate);
    }
  }

  return "127.0.0.1";
}

/** All eight groups of an IPv6 address, with whatever "::" stands for. */
function expandIpv6(ip: string): string[] {
  const [head = "", tail] = ip.toLowerCase().split("%")[0]!.split("::");
  const left = head.split(":").filter(Boolean);
  const right = (tail ?? "").split(":").filter(Boolean);
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(gap).fill("0"), ...right].map((group) =>
    group.replace(/^0+(?=.)/, ""),
  );
}

/**
 * The line somebody is on. One household or one rented server has a whole /56 of
 * IPv6 addresses, so all of those are one connection.
 */
function normalizeNetworkFingerprint(ip: string): string {
  if (!ip.includes(":")) return `ipv4:${ip}`;
  const groups = expandIpv6(ip);
  const fourth = (groups[3] ?? "0").padStart(4, "0").slice(0, 2);
  return `ipv6:${groups.slice(0, 3).join(":")}:${fourth}`;
}

/** The lines next door: where somebody with many addresses gets them from. */
function getNeighbourhood(ip: string): string {
  return ip.includes(":")
    ? `ipv6:${expandIpv6(ip).slice(0, 3).join(":")}`
    : `ipv4:${ip.split(".").slice(0, 3).join(".")}`;
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  return (
    ip === "127.0.0.1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

function maskIpForDisplay(ip: string): string {
  if (ip === "127.0.0.1") {
    return "127.0.0.1";
  }
  if (ip.includes(".")) {
    const octets = ip.split(".");
    if (octets.length === 4) {
      return `${octets[0]}.${octets[1]}.x.x`;
    }
  }
  if (ip.includes(":")) {
    const segs = ip.split(":");
    return `${segs.slice(0, 2).join(":")}::x`;
  }
  return "0.0.x.x";
}

async function resolveReverseDnsCached(ip: string): Promise<string | null> {
  if (isPrivateOrLoopbackIp(ip)) {
    return ip === "127.0.0.1" ? "localhost.dns" : "lan.local";
  }

  const now = Date.now();
  const cached = reverseDnsCache.get(ip);
  if (cached && cached.expiresAt > now) {
    return cached.hostname;
  }

  let hostname: string | null = null;
  try {
    const lookupPromise = dns.promises.reverse(ip);
    const timeoutPromise = new Promise<string[]>((_, reject) =>
      setTimeout(() => reject(new Error("dns-timeout")), REVERSE_DNS_TIMEOUT_MS),
    );
    const hosts = await Promise.race([lookupPromise, timeoutPromise]);
    hostname = hosts[0]?.trim() || null;
  } catch {
    hostname = null;
  }

  if (reverseDnsCache.size >= MAX_DNS_CACHE_ENTRIES) {
    const firstKey = reverseDnsCache.keys().next().value;
    if (firstKey !== undefined) reverseDnsCache.delete(firstKey);
  }
  reverseDnsCache.set(ip, {
    hostname,
    expiresAt: now + REVERSE_DNS_CACHE_TTL_MS,
  });

  return hostname;
}

/**
 * Automatically detects the visitor's client IP and derives a deterministic
 * HMAC network key for the per-network limits without blocking on PTR DNS timeouts.
 */
export async function detectNetworkIdentity(
  request: NextRequest,
): Promise<NetworkVoterIdentity> {
  const ip = extractClientIp(request);
  const now = Date.now();
  let resolvedHost: string | null = null;
  if (isPrivateOrLoopbackIp(ip)) {
    resolvedHost = ip === "127.0.0.1" ? "localhost.dns" : "lan.local";
  } else {
    const cached = reverseDnsCache.get(ip);
    if (cached && cached.expiresAt > now) {
      resolvedHost = cached.hostname;
    } else {
      // Warm reverse-DNS cache asynchronously so votes and polls return in <1ms.
      void resolveReverseDnsCached(ip);
    }
  }
  const maskedIp = maskIpForDisplay(ip);

  const fingerprintSeed = normalizeNetworkFingerprint(ip);
  const hash = (seed: string) =>
    crypto
      .createHmac("sha256", getHmacSecret())
      .update(seed)
      .digest("hex")
      .slice(0, 24);
  const voterKey = hash(fingerprintSeed);
  const areaKey = hash(`area:${getNeighbourhood(ip)}`);

  const shortTag = maskedIp;
  const dnsLabel = maskedIp;

  return {
    voterKey,
    areaKey,
    shortTag,
    dnsLabel,
    resolvedHost,
    maskedIp,
  };
}
