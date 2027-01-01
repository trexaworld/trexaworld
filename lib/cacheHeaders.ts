import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

/**
 * For answers that are the same for everyone. Vercel's cache reads the first
 * header, Cloudflare in front of it the second, and browsers always ask again.
 */
export function sharedFor(seconds: number, staleSeconds: number) {
  return {
    "Cache-Control": `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${staleSeconds}`,
    "Cloudflare-CDN-Cache-Control": `public, max-age=${seconds}, stale-while-revalidate=${staleSeconds}`,
  };
}

/**
 * The same answer for everyone, with a mark of what is in it: a browser that
 * already has exactly this is told so by Cloudflare, without getting it again.
 */
export function shareJson(data: unknown, seconds: number, staleSeconds: number) {
  const body = JSON.stringify(data);
  const mark = createHash("sha1").update(body).digest("base64url");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json",
      // Weak, so that it survives being compressed on the way.
      ETag: `W/"${mark}"`,
      ...sharedFor(seconds, staleSeconds),
    },
  });
}
