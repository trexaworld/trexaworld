import crypto from "node:crypto";

import {
  ANSWER_MINUTES,
  ANSWER_PACE_SECONDS,
  BOOST_MINUTES,
  BOOSTS_PER_DAY,
  GUEST_ATTACKS,
  type Boost,
} from "@/lib/boost";
import { HOLDER_COOLDOWN_SECONDS } from "@/lib/holder";
import { getNicknameDetails } from "@/lib/nicknameStore";
import { countAttacks } from "@/lib/voteStore";
import { readNotes, takeNote, writeNote, writeNoteOnce } from "@/lib/shortNotes";

/**
 * Who brought whom. A link carries a code that says nothing about its owner;
 * somebody new who came through it and stays to play speeds the owner up.
 */
const DAY_MS = 24 * 60 * 60 * 1_000;
/** Somebody new picks a nickname and attacks with it straight away. */
const NEW_FOR_MS = 10 * 60 * 1_000;
/** How long they have for the attacks that make them count. */
const STAYS_FOR_MS = 60 * 60 * 1_000;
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

interface Guest {
  ownerKey: string;
  name: string;
  connectionKey: string;
}

/**
 * Called after an attack that went through, so bots were turned away before. The
 * code comes with the first one only.
 */
export async function creditInviter(code: string | null, guest: Guest): Promise<void> {
  if (code) {
    const { createdAt = 0 } = (await getNicknameDetails(guest.ownerKey)) ?? {};
    if (Date.now() - createdAt > NEW_FOR_MS) return;
    // Friends who already play would only pass their links around.
    if ((await countAttacks(guest.name)) > 1) return;
    await writeNote(`came:${guest.ownerKey}`, code, STAYS_FOR_MS);
    return;
  }
  const [came] = await readNotes(`came:${guest.ownerKey}`);
  if (!came || (await countAttacks(guest.name)) < GUEST_ATTACKS) return;
  if (await takeNote(came.key)) await reward(came.value, guest);
}

async function reward(code: string, guest: Guest): Promise<void> {
  const [link] = await readNotes(`invite:${code}`);
  const owner = link?.value;
  if (!owner || owner === guest.ownerKey) return;
  const ownerDetails = await getNicknameDetails(owner);
  // Their own second phone.
  if (!ownerDetails || ownerDetails.networkKey === guest.connectionKey) return;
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
        pace: Number(running.value) || HOLDER_COOLDOWN_SECONDS,
        isNew: false,
      };
    }
    if (!due[0] || !(await takeNote(due[0].key))) return null;
    await writeNote(`boost:${ownerKey}`, "", BOOST_MS);
    return { secondsLeft: BOOST_MS / 1_000, pace: HOLDER_COOLDOWN_SECONDS, isNew: true };
  } catch (error) {
    console.error(error);
    return null;
  }
}

function answerKey(ownerKey: string, text: string): string {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const digest = crypto.createHash("sha256").update(words).digest("hex").slice(0, 24);
  return `said:${ownerKey}:${digest}`;
}

/** False when they said the very same thing within a day. */
export const rememberAnswer = (ownerKey: string, text: string): Promise<boolean> =>
  writeNoteOnce(answerKey(ownerKey, text), "", DAY_MS);

export const forgetAnswer = (ownerKey: string, text: string): Promise<boolean> =>
  takeNote(answerKey(ownerKey, text));

/** The pace for an answer. Null when they are fast already. */
export async function startAnswerBoost(ownerKey: string): Promise<Boost | null> {
  const lastsMs = ANSWER_MINUTES * 60 * 1_000;
  const isFirst = await writeNoteOnce(`boost:${ownerKey}`, String(ANSWER_PACE_SECONDS), lastsMs);
  return isFirst
    ? { secondsLeft: lastsMs / 1_000, pace: ANSWER_PACE_SECONDS, isNew: false }
    : null;
}
