import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";

import { publicEnv } from "@/lib/env";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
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
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return new URL(`https://${vercelUrl}`);
  }
  return new URL("http://localhost:3000");
}

const APP_TITLE = publicEnv.NEXT_PUBLIC_APP_NAME;
const APP_OG_TITLE = `${APP_TITLE} — Weekly Country Rankings`;
const APP_DESCRIPTION =
  "Vote for any nation once every 4 hours. The weekly leaderboard resets each Monday, and the 2026 champion is decided on December 30.";

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: APP_TITLE,
  description: APP_DESCRIPTION,
  applicationName: APP_TITLE,
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: APP_TITLE,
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
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070B12" },
    { media: "(prefers-color-scheme: light)", color: "#F5F5F7" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('wt_theme_mode_v1')==='light'){var r=document.documentElement;r.classList.remove('dark');r.style.colorScheme='light';}}catch(e){}",
          }}
        />
        <link
          rel="preload"
          href="/data/world.geojson"
          as="fetch"
          crossOrigin="anonymous"
        />
      </head>
      <body className="flex min-h-full flex-col bg-[#DCE6F2] text-[#1D1D1F] dark:bg-[#070B12] dark:text-[#F5F5F7]">
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            className:
              "!rounded-2xl !border !border-black/[0.08] dark:!border-white/[0.12] !bg-white/[0.97] dark:!bg-[#16181D]/[0.97] !text-[#1D1D1F] dark:!text-[#F5F5F7] !shadow-lg",
          }}
        />
      </body>
    </html>
  );
}
