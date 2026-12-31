"use client";

import { useSyncExternalStore } from "react";

import { BrandLogo } from "@/components/BrandLogo";

/**
 * Words of its own instead of the site's: this shows when the rest has failed.
 * What happened, what broke, what is missing, and the way out.
 */
const WORDS: Record<string, readonly [string, string, string, string]> = {
  en: ["Something broke", "Not your fault, for once.", "Nothing here", "Back to the war"],
  tr: ["Bir şey bozuldu", "Bu sefer suç sende değil.", "Burada bir şey yok", "Savaşa dön"],
  de: ["Etwas ist kaputt", "Diesmal bist du nicht schuld.", "Hier ist nichts", "Zurück in den Krieg"],
  es: ["Algo se rompió", "Por una vez, no es tu culpa.", "Aquí no hay nada", "Volver a la guerra"],
  fr: ["Quelque chose a cassé", "Pour une fois, ce n'est pas ta faute.", "Il n'y a rien ici", "Retour à la guerre"],
  pt: ["Algo quebrou", "Desta vez a culpa não é sua.", "Não há nada aqui", "Voltar à guerra"],
  ru: ["Что-то сломалось", "На этот раз вы не виноваты.", "Здесь ничего нет", "Вернуться на войну"],
  ja: ["問題が発生しました", "今回はあなたのせいではありません。", "ここには何もありません", "戦争に戻る"],
  ko: ["문제가 생겼어요", "이번엔 당신 잘못이 아니에요.", "여기엔 아무것도 없어요", "전쟁으로 돌아가기"],
  zh: ["出错了", "这次不怪你。", "这里什么都没有", "回到战场"],
};

const never = () => () => undefined;
/** The page's language, or the phone's where the address has none. */
const readLanguage = () => {
  const page = document.documentElement.lang;
  const own = (navigator.language.split("-")[0] ?? "en").toLowerCase();
  return page !== "en" || !(own in WORDS) ? page : own;
};

/** A whole page for when there is nothing else to show. */
export function Trouble({ isMissing = false }: { isMissing?: boolean }) {
  const language = useSyncExternalStore(never, readLanguage, () => "en");
  const [broke, excuse, missing, back] = WORDS[language] ?? WORDS.en!;
  return (
    <main
      lang={language}
      className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-6 bg-ground px-8 text-center"
    >
      <BrandLogo size={96} className="rounded-[26px]" />
      <div>
        <h1 className="board text-[56px] leading-[0.95] text-balance text-ink">
          {isMissing ? missing : broke}
        </h1>
        {isMissing ? null : <p className="mt-2 text-[17px] text-sub">{excuse}</p>}
      </div>
      {/* A full load on purpose: whatever broke starts over with it. */}
      <a
        href={language === "en" ? "/" : `/${language}`}
        className="press attack-button board flex h-16 items-center px-8 text-[28px] leading-none text-white"
      >
        {back}
      </a>
    </main>
  );
}
