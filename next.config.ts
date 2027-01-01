import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  // Cross-origin isolation enables SharedArrayBuffer / high-res timers for WebGL workers
  // while "credentialless" keeps remote HTTPS images working without requiring CORP headers.
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Embedder-Policy",
    value: "credentialless",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "worker-src 'self' blob:",
      "img-src 'self' data: blob: https:",
    ].join("; "),
  },
];

// Every translated language in lib/languages/list.ts.
const LANGUAGE = ":language(de|es|pt|fr|ru|tr|zh|ja|ko|it|nl|pl|uk|ro|cs|hu|el|sv|az|ar|fa|ur|hi|bn|th|vi|id|ms|fil)";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Written into the page and the server alike, see lib/version.ts.
  env: { SITE_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ?? "" },
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24,
    qualities: [75, 85, 90],
    maximumRedirects: 3,
    dangerouslyAllowSVG: false,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Restrict hostname to trusted CDN domains in production if known.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Allow direct text imports of GLSL/WGSL shader files in WebGL workers and components.
      "*.glsl": { type: "text" },
      "*.vert": { type: "text" },
      "*.frag": { type: "text" },
      "*.vs": { type: "text" },
      "*.fs": { type: "text" },
      "*.wgsl": { type: "text" },
    },
  },
  // The page lives in app/in/[lang]. A folder right at the top would answer every
  // unknown address too, with a page instead of a 404.
  async rewrites() {
    return [
      { source: `/${LANGUAGE}`, destination: "/in/:language" },
      { source: `/${LANGUAGE}/verify`, destination: "/in/:language/verify" },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // Only Cloudflare reads this one: the same page for everyone, for a minute.
      {
        source: `/${LANGUAGE}?`,
        headers: [
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "public, max-age=60, stale-while-revalidate=60",
          },
        ],
      },
      // Long-lived browser and CDN cache for the globe data and the flags
      {
        source: "/:file(globe.bin|flags.avif|flags.webp|flags-soft.webp|flags/.*)",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      // Immutable 1-year cache for static font assets
      // (next/font assets under /_next/static/media are cached automatically by Next.js).
      {
        source: "/:path*\\.(woff2|woff|ttf|otf)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
