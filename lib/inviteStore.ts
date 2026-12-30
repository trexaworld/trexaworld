import crypto from "node:crypto";

import { BOOST_MINUTES, BOOSTS_PER_DAY, type Boost } from "@/lib/boost";
import { getNicknameDetails } from "@/lib/nicknameStore";
import { isFirstAttack } from "@/lib/voteStore";
import { readNotes, takeNote, writeNote, writeNoteOnce } from "@/lib/shortNotes";

/**
 * Who brought whom. A link carries a code that says nothing about its owner;
 * the first attack of somebody new who came through it speeds the owner up.
 */
const DAY_MS = 24 * 60 * 60 * 1_000;
/** Somebody new picks a nickname and attacks with it straight away. */
const NEW_FOR_MS = 10 * 60 * 1_000;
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
  guest: { ownerKey: string; name: string; connectionKey: string },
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
  if (Date.now() - guestDetails.createdAt > NEW_FOR_MS) return;
  // Friends who already play would only pass their links around.
  if (!(await isFirstAttack(guest.name))) return;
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
