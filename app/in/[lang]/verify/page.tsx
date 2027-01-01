import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LanguageProvider } from "@/components/LanguageProvider";
import { VerifyWallet } from "@/components/VerifyWallet";
import { inLowerCase, isTranslated, TRANSLATED } from "@/lib/languages/list";
import { getMessages } from "@/lib/languages/messages";

export const generateStaticParams = () => TRANSLATED.map((lang) => ({ lang }));

export const metadata: Metadata = { robots: { index: false } };

export default async function TranslatedVerifyPage({
  params,
}: PageProps<"/in/[lang]/verify">) {
  const lang = inLowerCase((await params).lang);
  if (!isTranslated(lang)) notFound();
  return (
    <LanguageProvider language={lang} messages={await getMessages(lang)}>
      <VerifyWallet />
    </LanguageProvider>
  );
}
