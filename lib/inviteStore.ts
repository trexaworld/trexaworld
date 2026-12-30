import crypto from "node:crypto";

import { BOOST_MINUTES, BOOSTS_PER_DAY, type Boost } from "@/lib/boost";
import { getNicknameDetails } from "@/lib/nicknameStore";
import { readNotes, takeNote, writeNote, writeNoteOnce } from "@/lib/shortNotes";

/**
 * Who brought whom. A link carries a code that says nothing about its owner;
 * the first attack of somebody new who came through it speeds the owner up.
 */
const HOUR_MS = 60 * 60 * 1_000;
const DAY_MS = 24 * HOUR_MS;
const LINK_LASTS_MS = 60 * DAY_MS;
/** One connection is somebody new only once in a while. */
const NEW_AGAIN_MS = 30 * DAY_MS;
const BOOST_MS = BOOST_MINUTES * 60 * 1_000;

export async function getInviteCode(ownerKey: string): Promise<string> {
  const digest = crypto.createHash("sha256").update(`invite:${ownerKey}`).digest("hex");
  const code = BigInt(`0x${digest}`).toString(36).slice(0, 10);
  await writeNote(`invite:${code}`, ownerKey, LINK_LASTS_MS);
  return code;
}

/** Called after an attack that went through, so bots were turned away before. */
export async function creditInviter(
  code: string,
  guest: { ownerKey: string; connectionKey: string },
): Promise<void> {
  const [link] = await readNotes(`invite:${code}`);
  const owner = link?.value;
  if (!owner || owner === guest.ownerKey) return;
  const [ownerDetails, guestDetails] = await Promise.all([
    getNicknameDetails(owner),
    getNicknameDetails(guest.ownerKey),
  ]);
  if (!ownerDetails || !guestDetails) return;
  // Their own second phone, or somebody who has been playing for a while.
  if (ownerDetails.networkKey === guest.connectionKey) return;
  if (Date.now() - guestDetails.createdAt > HOUR_MS) return;
  const isFirst =
    (await writeNoteOnce(`guest:${guest.ownerKey}`, code, NEW_AGAIN_MS)) &&
    (await writeNoteOnce(`guest:${guest.connectionKey}`, code, NEW_AGAIN_MS));
  if (!isFirst) return;
  await writeNote(`brought:${owner}:${guest.ownerKey}`, "", DAY_MS);
  if ((await readNotes(`brought:${owner}:`)).length > BOOSTS_PER_DAY) return;
  await writeNote(`due:${owner}:${guest.ownerKey}`, "", DAY_MS);
}

/**
 * The faster pace somebody has earned. It starts when they are there to use it,
 * one after the other. Trouble finding out means the usual wait.
 */
export async function getBoost(ownerKey: string): Promise<Boost | null> {
  try {
    const [[running], due] = await Promise.all([
      readNotes(`boost:${ownerKey}`),
      readNotes(`due:${ownerKey}:`),
    ]);
    if (running) {
      return {
        secondsLeft: Math.ceil((running.expiresAt - Date.now()) / 1_000),
        isNew: false,
      };
    }
    if (!due[0] || !(await takeNote(due[0].key))) return null;
    await writeNote(`boost:${ownerKey}`, "", BOOST_MS);
    return { secondsLeft: BOOST_MS / 1_000, isNew: true };
  } catch (error) {
    console.error(error);
    return null;
  }
}
