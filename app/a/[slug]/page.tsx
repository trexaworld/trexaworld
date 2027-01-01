import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import HomePage from "@/app/page";
import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { parseAskSlug, QUESTIONS } from "@/lib/ask";
import { isTranslated } from "@/lib/languages/list";
import { getMessages } from "@/lib/languages/messages";
import { createTranslate } from "@/lib/languages/translate";

// The other languages are built by their first visitor and kept.
export const generateStaticParams = () =>
  QUESTIONS.map(({ id }) => ({ slug: `en-${id}-1` }));

export async function generateMetadata({
  params,
}: PageProps<"/a/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const link = parseAskSlug(slug);
  if (!link) return { robots: { index: false } };
  const t = isTranslated(link.language)
    ? createTranslate(link.language, await getMessages(link.language))
    : createTranslate("en", {});
  const title = `“${t(link.ask)}”`;
  const description = t(link.answer, { rank: link.rank });
  const image = {
    url: `/api/ask-card/${slug}?v=2`,
    width: 1200,
    height: 630,
    alt: description,
  };
  return {
    title: `${title} · ${BRAND_NAME}`,
    description,
    robots: { index: false },
    openGraph: {
      type: "website",
      siteName: BRAND_NAME,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      site: `@${X_HANDLE}`,
      title,
      description,
      images: [image],
    },
  };
}

/** Links to answers it never gave lead nowhere. */
async function KnownAnswer({ params }: PageProps<"/a/[slug]">) {
  if (!parseAskSlug((await params).slug)) notFound();
  return null;
}

/** The game itself; only the preview of the link is different. */
export default function AskLinkPage(props: PageProps<"/a/[slug]">) {
  return (
    <>
      <Suspense fallback={null}>
        <KnownAnswer {...props} />
      </Suspense>
      <HomePage />
    </>
  );
}
