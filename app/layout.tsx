import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Sofia_Sans_Extra_Condensed } from "next/font/google";

import { Messages } from "@/components/Messages";
import { ASK_EARLY, FILL_GAPS } from "@/lib/early";
import { LANGUAGES, OPEN_IN_LANGUAGE } from "@/lib/languages/list";
import { BRAND_DESCRIPTION, BRAND_NAME, X_HANDLE, X_URL } from "@/lib/brand";
import { resolveSiteUrl } from "@/lib/siteUrl";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  // iPhones and Macs have their own, so only the others fetch it.
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

/** Names and numbers, as on a scoreboard. */
const board = Sofia_Sans_Extra_Condensed({
  variable: "--font-board",
  weight: "900",
  subsets: ["latin"],
});

const APP_TITLE = BRAND_NAME;
const APP_OG_TITLE = `${BRAND_NAME}: Countries at War`;
const APP_DESCRIPTION = BRAND_DESCRIPTION;

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: APP_OG_TITLE,
  description: APP_DESCRIPTION,
  applicationName: APP_TITLE,
  // Every link a player shares carries a code of its own; it is one page to a search.
  alternates: { canonical: "./" },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: APP_TITLE,
    // Not "black-translucent": iOS then lays the page out one status bar too
    // short and leaves a black strip at the bottom that nothing can paint
    // (https://bugs.webkit.org/show_bug.cgi?id=313800).
    statusBarStyle: "default",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: APP_TITLE,
    title: APP_OG_TITLE,
    description: APP_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    site: `@${X_HANDLE}`,
    title: APP_OG_TITLE,
    description: APP_DESCRIPTION,
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  // Night, like the page itself; useTheme changes it for who chose the day.
  themeColor: "#04070C",
};

const OPEN_BY_DAY = `try{if(localStorage.getItem("wt_theme_mode_v1")==="light"){var r=document.documentElement;r.classList.remove("dark");r.style.colorScheme="light"}}catch(e){}`;

/** For search engines: what this is, in their own words. */
const ABOUT = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: BRAND_NAME, url: resolveSiteUrl().href },
    {
      "@type": ["VideoGame", "WebApplication"],
      name: APP_OG_TITLE,
      url: resolveSiteUrl().href,
      description: APP_DESCRIPTION,
      image: new URL("/opengraph-image", resolveSiteUrl()).href,
      genre: ["Strategy", "Parody"],
      gamePlatform: "Web browser",
      applicationCategory: "GameApplication",
      operatingSystem: "Any",
      playMode: "MultiPlayer",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      inLanguage: LANGUAGES.map(({ code }) => code),
      sameAs: X_URL,
    },
  ],
}).replaceAll("<", "\\u003c");

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${board.variable} dark h-full antialiased`}
      style={{ colorScheme: "dark" }}
    >
      <head>
        {/* The bot check comes from there, and everybody needs it before the first attack. */}
        <link rel="preconnect" href="https://challenges.cloudflare.com" />
        {/* Before the first paint, so the page never changes colour or language while it opens. */}
        <script dangerouslySetInnerHTML={{ __html: [FILL_GAPS, OPEN_BY_DAY, OPEN_IN_LANGUAGE, ASK_EARLY].join(";") }} />
      </head>
      <body className="flex min-h-full flex-col bg-ground text-ink">
        {children}
        <Messages />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ABOUT }} />
      </body>
    </html>
  );
}
