import { AMMO, type Ammo } from "@/lib/ammo";
import { readNotesOf, writeNote } from "@/lib/shortNotes";
import type { Attack } from "@/lib/war";

/** Longer than an attack stays among the last ones. */
const KEPT_MS = 60 * 60 * 1_000;
const keyOf = (number: number) => `ammo:${number}`;

/** Only for fun, so an attack never fails because of it. */
export async function noteAmmo(number: number, ammo: Ammo | undefined) {
  if (!ammo || ammo === "rocket") return;
  await writeNote(keyOf(number), ammo, KEPT_MS).catch((error: unknown) =>
    console.error("[ammo] Not noted:", error),
  );
}

/** What everybody else needs to see it fly. */
export async function withAmmo(attacks: Attack[]): Promise<Attack[]> {
  if (attacks.length === 0) return attacks;
  try {
    const notes = await readNotesOf(attacks.map(({ number }) => keyOf(number)));
    return attacks.map((attack) => {
      const thrown = notes.get(keyOf(attack.number));
      const ammo = thrown && AMMO.find((known) => known === thrown);
      return ammo ? { ...attack, ammo } : attack;
    });
  } catch (error) {
    console.error("[ammo] Not read:", error);
    return attacks;
  }
}
