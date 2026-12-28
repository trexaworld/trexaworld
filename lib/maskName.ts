// Found anywhere in a name, whatever is put between or repeated in the letters.
const HIDDEN_ANYWHERE = [
  "pornhub", "porno", "porn", "hentai", "xnxx", "xvideos", "blowjob", "dildo",
  "cumshot", "penis", "vagina", "pussy", "bitch", "fuck", "fucker",
  "motherfucker", "asshole", "fck", "whore", "nigger", "nigga", "faggot", "hitler",
  "orospu", "siktir", "sikeyim", "sikerim", "yarrak", "yarak", "amcik",
  "pezevenk", "gotveren", "kahpe",
];
// Also parts of ordinary names (Essex, Hancock), so only as a word of their own.
const HIDDEN_WORDS = new Set([
  "sex", "sexy", "seks", "sikis", "sik", "anal", "dick", "cock", "cum", "tits",
  "boobs", "nude", "nudes", "shit", "slut", "cunt", "rape", "rapist", "nazi",
  "fag", "ibne", "gavat", "tasak", "amk", "göt", "piç",
]);

const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t",
  "@": "a", $: "s", "!": "i",
};
const ANYWHERE = new RegExp(
  [...HIDDEN_ANYWHERE]
    .sort((a, b) => b.length - a.length)
    .map((word) => [...word].join("+") + "+")
    .join("|"),
  "g",
);

function plain(char: string): string {
  const base = char.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return base === "ı" ? "i" : (LEET[base] ?? base);
}

/**
 * Hides a rude word in a nickname but its first and last letter: "p***o".
 * New ones are refused; this covers the names picked before that.
 */
export function maskName(name: string): string {
  const chars = Array.from(name);
  const hide = (start: number, end: number) => {
    for (let i = start + 1; i < end; i += 1) chars[i] = "*";
  };

  let letters = "";
  const places: number[] = [];
  chars.forEach((char, index) => {
    for (const letter of plain(char)) {
      if (!/[a-z]/.test(letter)) continue;
      letters += letter;
      places.push(index);
    }
  });
  for (const match of letters.matchAll(ANYWHERE)) {
    hide(
      places[match.index] ?? 0,
      places[match.index + match[0].length - 1] ?? 0,
    );
  }

  const original = Array.from(name);
  let start = 0;
  for (let i = 0; i <= original.length; i += 1) {
    if (i < original.length && /[\p{L}\p{N}\p{M}@$!]/u.test(original[i] ?? "")) {
      continue;
    }
    const word = original.slice(start, i);
    if (
      HIDDEN_WORDS.has(word.map(plain).join("").replace(/\d+$/, "")) ||
      HIDDEN_WORDS.has(word.join("").normalize("NFC").toLowerCase())
    ) {
      hide(start, i - 1);
    }
    start = i + 1;
  }
  return chars.join("");
}

export function isRudeName(name: string): boolean {
  return maskName(name) !== name;
}
