import { readNotesOf, writeNote } from "@/lib/shortNotes";
import { WARM_UP_ATTACKS } from "@/lib/war";

const DAY_MS = 24 * 60 * 60 * 1_000;

const keysOf = (turnKey: string) =>
  Array.from({ length: WARM_UP_ATTACKS }, (_, index) => `warm:${turnKey}:${index}`);

/**
 * The first few attacks of a day follow each other quickly, so whoever just
 * came sees what this is before the first long wait. Counted by turn, so a
 * second nickname on the same connection starts no second one.
 */
export async function readWarmUp(turnKey: string) {
  const keys = keysOf(turnKey);
  const used = await readNotesOf(keys).catch((error: unknown) => {
    console.error("[warm-up]", error);
    return null;
  });
  const next = used && keys.find((key) => !used.has(key));
  // After the last one the usual wait begins.
  const isLast = next === keys[keys.length - 1];
  return {
    isWarm: Boolean(next) && !isLast,
    isLast,
    /** Only once the attack is made: a refused one takes nothing. */
    use: async () => {
      if (next) await writeNote(next, "", DAY_MS);
    },
  };
}
