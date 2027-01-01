import type { Metadata } from "next";
import { notFound } from "next/navigation";

import HomePage from "@/app/page";
import { LanguageProvider } from "@/components/LanguageProvider";
import { BRAND_DESCRIPTION, BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { inLowerCase, isTranslated, TRANSLATED } from "@/lib/languages/list";
import { getMessages } from "@/lib/languages/messages";
import { createTranslate } from "@/lib/languages/translate";

export const generateStaticParams = () => TRANSLATED.map((lang) => ({ lang }));

export async function generateMetadata({
  params,
}: PageProps<"/in/[lang]">): Promise<Metadata> {
  const lang = inLowerCase((await params).lang);
  if (!isTranslated(lang)) return { robots: { index: false } };
  const t = createTranslate(lang, await getMessages(lang));
  const title = `${BRAND_NAME}: ${t("Countries at War")}`;
  const description = t(BRAND_DESCRIPTION);
  const images = ["/opengraph-image"];
  return {
    title,
    description,
    alternates: { canonical: `/${lang}` },
    openGraph: { type: "website", url: `/${lang}`, siteName: BRAND_NAME, title, description, images },
    twitter: { card: "summary_large_image", site: `@${X_HANDLE}`, title, description, images },
  };
}

/** The game in another language. English lives at the front door. */
export default async function TranslatedHomePage({ params }: PageProps<"/in/[lang]">) {
  const lang = inLowerCase((await params).lang);
  if (!isTranslated(lang)) notFound();
  return (
    <LanguageProvider language={lang} messages={await getMessages(lang)}>
      <HomePage />
    </LanguageProvider>
  );
}
