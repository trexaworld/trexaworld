import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Sofia_Sans_Extra_Condensed } from "next/font/google";
import { Toaster } from "sonner";

import { ASK_EARLY } from "@/lib/early";
import { OPEN_IN_LANGUAGE } from "@/lib/languages/list";
import { BRAND_DESCRIPTION, BRAND_NAME, X_HANDLE } from "@/lib/brand";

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

function resolveMetadataBase(): URL {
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

const APP_TITLE = BRAND_NAME;
const APP_OG_TITLE = `${BRAND_NAME}: Countries at War`;
const APP_DESCRIPTION = BRAND_DESCRIPTION;

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: APP_OG_TITLE,
  description: APP_DESCRIPTION,
  applicationName: APP_TITLE,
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
  themeColor: "#000000",
};

const OPEN_BY_DAY = `try{if(localStorage.getItem("wt_theme_mode_v1")==="light"){var r=document.documentElement;r.classList.remove("dark");r.style.colorScheme="light"}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${board.variable} dark h-full antialiased`}
      style={{ colorScheme: "dark" }}
    >
      <head>
        {/* Before the first paint, so the page never changes colour or language while it opens. */}
        <script dangerouslySetInnerHTML={{ __html: [OPEN_BY_DAY, OPEN_IN_LANGUAGE, ASK_EARLY].join(";") }} />
        {/* Behind the scripts: a button that works comes before a flag. */}
        <link rel="preload" href="/flags.webp?v=2" as="image" fetchPriority="low" />
        <link
          rel="preload"
          href="/globe.bin"
          as="fetch"
          crossOrigin="anonymous"
          fetchPriority="low"
        />
      </head>
      <body className="flex min-h-full flex-col bg-ground text-ink">
        {children}
        <Toaster
          position="top-center"
          offset={24}
          mobileOffset={{ top: "calc(var(--safe-top) + 12px)" }}
          toastOptions={{
            classNames: {
              description: "!text-sub",
              actionButton:
                "!h-9 !rounded-full !bg-accent !px-4 !text-[15px] !font-semibold !text-white",
            },
            className:
              "!rounded-2xl !border-0 !bg-panel !text-ink !shadow-float !font-sans",
          }}
        />
      </body>
    </html>
  );
}
