import type { Translate } from "@/lib/languages/translate";

/** Ready calls for the chat. Sent in English, so everybody reads them in their own language. */
const CRIES = [
  { text: "Attack!", line: "⚔️ Attack!" },
  { text: "Revenge", line: "Revenge 😤" },
  { text: "Help", line: "Help 🆘" },
] as const;

/** What a line says to this reader, or null when it is no ready call. */
export function readCry(t: Translate, line: string): string | null {
  const cry = CRIES.find((ready) => ready.line === line);
  return cry ? cry.line.replace(cry.text, t(cry.text)) : null;
}

/** A call as it was put in the field, back in English. Anything else stays as written. */
export function cryInEnglish(t: Translate, body: string): string {
  return CRIES.find(({ line }) => readCry(t, line) === body)?.line ?? body;
}
