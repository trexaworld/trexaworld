import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import HomePage from "@/app/page";
import { BRAND_DESCRIPTION, BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { listWarSlugs, parseWarSlug } from "@/lib/warLink";

// Built ahead of time, so a post that spreads costs no server work.
export const generateStaticParams = listWarSlugs;

export async function generateMetadata({
  params,
}: PageProps<"/w/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const link = parseWarSlug(slug);
  if (!link) return { robots: { index: false } };
  const title = `${link.country.flag} ${link.title}`;
  const image = {
    url: `/api/war-card/${slug}?v=4`,
    width: 1200,
    height: 630,
    alt: link.title,
  };
  return {
    title: `${title} · ${BRAND_NAME}`,
    description: BRAND_DESCRIPTION,
    robots: { index: false },
    openGraph: {
      type: "website",
      siteName: BRAND_NAME,
      title,
      description: BRAND_DESCRIPTION,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      site: `@${X_HANDLE}`,
      title,
      description: BRAND_DESCRIPTION,
      images: [image],
    },
  };
}

/** Links to countries that don't exist lead nowhere. */
async function KnownCountry({ params }: PageProps<"/w/[slug]">) {
  if (!parseWarSlug((await params).slug)) notFound();
  return null;
}

/** The game itself; only the preview of the link is different. */
export default function WarLinkPage(props: PageProps<"/w/[slug]">) {
  return (
    <>
      <Suspense fallback={null}>
        <KnownCountry {...props} />
      </Suspense>
      <HomePage />
    </>
  );
}
