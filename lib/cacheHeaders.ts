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
