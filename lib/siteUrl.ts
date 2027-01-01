/** Where the site lives, for links that leave it. */
export function resolveSiteUrl(): URL {
  const explicitSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicitSiteUrl) {
    try {
      return new URL(explicitSiteUrl);
    } catch {
      // Fallback to default below
    }
  }
  // The production domain first: per-deployment URLs can sit behind a login,
  // which would break link previews.
  const vercelUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return new URL(`https://${vercelUrl}`);
  }
  return new URL("http://localhost:3000");
}
