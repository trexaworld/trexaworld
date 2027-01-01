import crypto from "node:crypto";

import { BOOST_MINUTES, BOOST_PACE_SECONDS, type Boost } from "@/lib/boost";
import { readNotes, takeNote, writeNoteOnce } from "@/lib/shortNotes";

const DAY_MS = 24 * 60 * 60 * 1_000;
const BOOST_MS = BOOST_MINUTES * 60 * 1_000;

/** The faster pace somebody has right now. Trouble finding out means the usual wait. */
export async function getBoost(ownerKey: string): Promise<Boost | null> {
  try {
    const [running] = await readNotes(`boost:${ownerKey}`);
    return running
      ? {
          secondsLeft: Math.ceil((running.expiresAt - Date.now()) / 1_000),
          pace: BOOST_PACE_SECONDS,
        }
      : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

function commentKey(ownerKey: string, text: string): string {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const digest = crypto.createHash("sha256").update(words).digest("hex").slice(0, 24);
  return `said:${ownerKey}:${digest}`;
}

/** False when they said the very same thing within a day. */
export const rememberComment = (ownerKey: string, text: string): Promise<boolean> =>
  writeNoteOnce(commentKey(ownerKey, text), "", DAY_MS);

export const forgetComment = (ownerKey: string, text: string): Promise<boolean> =>
  takeNote(commentKey(ownerKey, text));

/** Null when they are fast already. */
export async function startBoost(ownerKey: string): Promise<Boost | null> {
  const isFirst = await writeNoteOnce(`boost:${ownerKey}`, String(BOOST_PACE_SECONDS), BOOST_MS);
  return isFirst ? { secondsLeft: BOOST_MS / 1_000, pace: BOOST_PACE_SECONDS } : null;
}
