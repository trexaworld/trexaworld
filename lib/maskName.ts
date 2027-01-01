import {
  ANYWHERE,
  EXACT,
  EXACT_STARTS,
  FINE,
  FINE_AS_WRITTEN,
  HATE_ANYWHERE,
  HATE_PHRASES,
  HATE_WORDS,
  NAME_ANYWHERE,
  NAME_WORDS,
  PHRASES,
  STARTS,
  WHOLE,
} from "@/lib/badWords";

const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t",
  "@": "a", $: "s", "!": "i", "€": "e", "|": "i",
};
/** Letters of other scripts that pass for Latin ones: "fuсk" with a Russian с. */
const LOOKALIKES: Record<string, string> = {
  а: "a", в: "b", с: "c", е: "e", н: "h", і: "i", ј: "j", к: "k", м: "m",
  о: "o", р: "p", ѕ: "s", т: "t", у: "y", х: "x", α: "a", ε: "e", ι: "i",
  κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
  э: "e", є: "e", ә: "e", ё: "e", г: "r", я: "r", п: "n", и: "n", ь: "b", ԁ: "d",
  һ: "h", ӏ: "l", ԛ: "q", ԝ: "w", η: "n", β: "b", δ: "d", σ: "o", ω: "w", γ: "y", ц: "u",
};
const SAME_LETTERS: Record<string, string> = {
  ı: "i", ß: "ss", ł: "l", đ: "d", ø: "o", æ: "ae", œ: "oe", ς: "σ",
  ə: "e", ǝ: "e", ɛ: "e", ɑ: "a", ɡ: "g", ɩ: "i", ŋ: "n",
  أ: "ا", إ: "ا", آ: "ا", ى: "ي", ی: "ي", ک: "ك", ة: "ه", ـ: "",
  // Persian's invisible joiner: no letter.
  "\u200C": "",
};
/** ɴɪᴄᴋɴᴀᴍᴇ */
const SMALL_CAPS = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ";
Array.from(SMALL_CAPS, (cap, i) => (SAME_LETTERS[cap] = "abcdefghijklmnoprstuvwyz"[i] ?? cap));
/** Their marks are letters or tones, so taking them off changes the word. */
const KEEPS_MARKS = /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Thai}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u;

const foldCache = new Map<string, string>();
/** One character as it is compared: no case, accents or digit tricks. */
function fold(char: string): string {
  const known = foldCache.get(char);
  if (known !== undefined) return known;
  const wide = char.normalize("NFKC").toLowerCase();
  const base = KEEPS_MARKS.test(wide)
    ? wide
    : wide.normalize("NFKD").replace(/\p{M}/gu, (mark) =>
        KEEPS_MARKS.test(mark) ? mark : "",
      );
  const folded = Array.from(base, (c) => SAME_LETTERS[c] ?? LEET[c] ?? c).join("");
  if (foldCache.size < 5_000) foldCache.set(char, folded);
  return folded;
}
const foldAll = (text: string) => Array.from(text.normalize("NFC"), fold).join("");

/** "fuuuck" is still "fuck". */
const stretchy = (word: string) =>
  Array.from(word, (c) => `${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}+`).join("");
const oneOf = (words: readonly string[]) =>
  [...new Set(words.map(foldAll))]
    .sort((a, b) => b.length - a.length)
    .map(stretchy)
    .join("|");

interface Net {
  anywhere: RegExp;
  word: RegExp;
}
const makeNet = (anywhere: readonly string[], whole: readonly string[]): Net => ({
  anywhere: new RegExp(oneOf(anywhere), "gu"),
  word: new RegExp(`^(?:(?:${oneOf(STARTS)}).*|(?:${oneOf(whole)})s?)$`, "u"),
});
const TEXT_NET = makeNet(ANYWHERE, WHOLE);
const NAME_NET = makeNet(
  [...ANYWHERE, ...NAME_ANYWHERE],
  [...WHOLE, ...NAME_WORDS],
);
const IS_FINE = new RegExp(`^(?:${oneOf(FINE)})`, "u");
const EXACT_WORDS = new Set(EXACT);
const makePhraseNet = (phrases: readonly string[]) =>
  new RegExp(
    `(?<= )(?:${phrases
      .map((phrase) => {
        const isOpen = phrase.endsWith("*");
        const words = foldAll(isOpen ? phrase.slice(0, -1) : phrase).split(" ");
        return words.map(stretchy).join(" ") + (isOpen ? "[^ ]*" : "");
      })
      .join("|")})(?= )`,
    "gu",
  );
const PHRASE_NET = makePhraseNet(PHRASES);
const HATE_WORD = new RegExp(`^(?:${oneOf(HATE_WORDS)})s?$`, "u");
const HATE_INSIDE = new RegExp(oneOf(HATE_ANYWHERE), "u");
const HATE_PHRASE = new RegExp(makePhraseNet(HATE_PHRASES).source, "u");

interface Token {
  /** Where each folded letter sits in the text. */
  places: number[];
  letters: string;
}

const WORD_CHAR = /[\p{L}\p{N}\p{M}\u200C@$!€|]/u;
const LETTER = /\p{L}|\p{M}/u;

const mixesScripts = (text: string) =>
  /\p{Script=Latin}/u.test(text) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(text);

/** The words of a text, with "f.u.c.k" and "f u c k" put back together. */
function tokenize(chars: readonly string[]): Token[] {
  const runs: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < chars.length; i += 1) {
    if (!WORD_CHAR.test(chars[i] ?? "")) continue;
    let end = i;
    while (WORD_CHAR.test(chars[end + 1] ?? "")) end += 1;
    const next = end + 1;
    // An exclamation mark at either side is just that.
    while (end > i && /[!|]/.test(chars[end] ?? "")) end -= 1;
    runs.push({ start: i, end });
    i = next;
  }

  const toToken = (parts: typeof runs): Token => {
    const token: Token = { places: [], letters: "" };
    const text = parts.flatMap(({ start, end }) => chars.slice(start, end + 1));
    const isMixed = mixesScripts(text.join(""));
    for (const { start, end } of parts) {
      for (let i = start; i <= end; i += 1) {
        const folded = fold(chars[i] ?? "");
        for (const letter of isMixed ? (LOOKALIKES[folded] ?? folded) : folded) {
          token.letters += letter;
          token.places.push(i);
        }
      }
    }
    return token;
  };

  const tokens = runs.map((run) => toToken([run]));
  for (let i = 0; i < runs.length; i += 1) {
    let j = i;
    const isSingle = (index: number) => {
      const run = runs[index];
      return run !== undefined && run.end === run.start && LETTER.test(chars[run.start] ?? "");
    };
    while (isSingle(j)) j += 1;
    if (j - i >= 3) tokens.push(toToken(runs.slice(i, j)));
    if (j > i) i = j - 1;
  }
  return tokens;
}

/** How many characters at the start are an ordinary word; what is glued to it still counts. */
const fineLength = (raw: string) => Array.from(FINE_AS_WRITTEN.exec(raw)?.[0] ?? "").length;

/** Which characters to hide, as [first, last] of each rude word. */
function findRude(chars: readonly string[], net: Net): Array<[number, number]> {
  const found: Array<[number, number]> = [];
  const add = (first: number | undefined, last: number | undefined) => {
    if (first !== undefined && last !== undefined) found.push([first, last]);
  };
  const tokens = tokenize(chars);
  let line = " ";
  const linePlaces = [0];
  for (const { letters, places } of tokens) {
    const first = places[0];
    const last = places.at(-1);
    if (first === undefined || last === undefined) continue;
    line += `${letters} `;
    linePlaces.push(...places, last);
    if (IS_FINE.test(letters)) continue;
    const raw = chars.slice(first, last + 1).join("").toLowerCase();
    const fineUntil = first + fineLength(raw);
    // "amk31" and "sh1t": digits can be letters or just digits.
    const bare = /\d$/.test(raw)
      ? foldAll(raw.replace(/\d+$/, ""))
      : letters;
    if (
      fineUntil === first &&
      (net.word.test(letters) ||
        net.word.test(bare) ||
        EXACT_WORDS.has(raw) ||
        EXACT_STARTS.some((start) => raw.startsWith(start)))
    ) {
      add(first, last);
      continue;
    }
    for (const match of letters.matchAll(net.anywhere)) {
      if ((places[match.index] ?? 0) < fineUntil) continue;
      add(places[match.index], places[match.index + match[0].length - 1]);
    }
  }
  for (const match of line.matchAll(PHRASE_NET)) {
    add(linePlaces[match.index], linePlaces[match.index + match[0].length - 1]);
  }
  return found;
}

/** Hides all but the first and last letter: "p***o". */
function hide(chars: string[], ranges: ReadonlyArray<[number, number]>): string {
  for (const [first, last] of ranges) {
    // Two letters would leave everything readable.
    const end = last - first < 2 ? last + 1 : last;
    for (let i = first + 1; i < end; i += 1) {
      if (chars[i] !== " ") chars[i] = "*";
    }
  }
  return chars.join("");
}

/** Everything in a name, whatever is put between the letters. */
function findInName(chars: readonly string[]): Array<[number, number]> {
  const found = findRude(chars, NAME_NET);
  const letters: string[] = [];
  const places: number[] = [];
  const isMixed = mixesScripts(chars.join(""));
  chars.forEach((char, index) => {
    if (!WORD_CHAR.test(char)) return;
    const folded = fold(char);
    for (const letter of isMixed ? (LOOKALIKES[folded] ?? folded) : folded) {
      letters.push(letter);
      places.push(index);
    }
  });
  const joined = letters.join("");
  if (IS_FINE.test(joined)) return found;
  const fineUntil = fineLength(chars.join("").toLowerCase());
  for (const match of joined.matchAll(NAME_NET.anywhere)) {
    const first = places[match.index];
    const last = places[match.index + match[0].length - 1];
    if (first !== undefined && last !== undefined && first >= fineUntil) found.push([first, last]);
  }
  return found;
}

/** Hate in a name, also when it is glued together: "KillKikes", "p a j_e e t". */
function isHatefulName(name: string): boolean {
  const apart = name
    .normalize("NFC")
    .replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 ")
    .replace(/(\p{Lu})(?=\p{Lu}\p{Ll})/gu, "$1 ")
    .replace(/\d+$/, "");
  const joined = tokenize(Array.from(name.normalize("NFC")).filter((char) => WORD_CHAR.test(char)));
  return (
    isHateful(name) ||
    isHateful(apart) ||
    joined.some(({ letters }) => HATE_INSIDE.test(letters))
  );
}

/** New rude names are refused; this covers the ones picked before that. */
export function maskName(name: string): string {
  const chars = Array.from(name.normalize("NFC"));
  // Of hate nothing is left to read, not only the one word.
  return hide(chars, isHatefulName(name) ? [[0, chars.length - 1]] : findInName(chars));
}

/** A message with its swearing starred out. */
export function maskText(text: string): string {
  const chars = Array.from(text.normalize("NFC"));
  return hide(chars, findRude(chars, TEXT_NET));
}

export function isRudeName(name: string): boolean {
  return isHatefulName(name) || findInName(Array.from(name.normalize("NFC"))).length > 0;
}

/** "I hope they get beaten to death": wishes for people, not moves of the game. */
const CRUELTY =
  "enslaved|raped|tortured|slaughtered|genocided|exterminated|lynched|gased|beheaded|beaten to death|burned alive|burnt alive";
const WISHES = [
  new RegExp(` (?:hope|wish|want|should|must|deserve|deserves|need|ned)(?: [^ ]+){0,9} (?:${CRUELTY}) `, "u"),
  / (?:hope|wish) (?:you|u|they|he|she|al|your family|ur family)(?: [^ ]+){0,3} (?:die|dies|dead) /u,
  / (?:beat|beaten|burn|stone|starve) (?:(?:you|them|him|her|al) )*(?:to death|alive) /u,
];

/** Hate or a threat, in any of the site's languages: refused, not starred out. */
export function isHateful(text: string): boolean {
  // "k.i.l.l yourself": spelled out letters are one word again.
  const plain = text
    .normalize("NFC")
    .replace(/(?<!\p{L})(?:\p{L}[\s.\-_*]+){2,}\p{L}(?!\p{L})/gu, (run) =>
      run.replace(/[\s.\-_*]/g, ""),
    );
  const words = tokenize(Array.from(plain)).map(({ letters }) => letters);
  return (
    words.some((word) => HATE_WORD.test(word) || HATE_INSIDE.test(word)) ||
    HATE_PHRASE.test(` ${words.join(" ")} `) ||
    WISHES.some((wish) =>
      wish.test(` ${words.join(" ")} `.replace(/(\p{L})\1+/gu, "$1")),
    )
  );
}
