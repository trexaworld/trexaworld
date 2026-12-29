import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import { getHolding, linkWallet, unlinkWallet } from "@/lib/holderStore";
import { createTicket, openTicket } from "@/lib/holderTicket";
import { getPlayer, type Player } from "@/lib/nicknameStore";
import { NO_STORE, refuse } from "@/lib/player";
import { hasSigned } from "@/lib/solana";

const askSchema = z.object({ ticket: z.string().max(1_000).optional() });
const proofSchema = z.object({
  ticket: z.string().max(1_000),
  wallet: z.string().max(60),
  /** Base 64. */
  signature: z.string().max(200),
});
const TRY_AGAIN = "Couldn't reach Solana. Try again in a moment.";
const TOO_OLD = "This took too long. Start again from the site.";
const GAP_MS = 2_000;

/** One look at the chain at a time per player; the free access is shared. */
const lastLook = new Map<string, number>();
function isTooSoon(ownerKey: string): boolean {
  const now = Date.now();
  if (now - (lastLook.get(ownerKey) ?? 0) < GAP_MS) return true;
  if (lastLook.size > 5_000) lastLook.clear();
  lastLook.set(ownerKey, now);
  return false;
}

async function answer(run: () => Promise<object>): Promise<Response> {
  await connection();
  try {
    const result = await run();
    if (result instanceof Response) return result;
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    console.error(error);
    return refuse(503, TRY_AGAIN);
  }
}

/** Runs for the player asking, or says why it cannot. */
function asPlayer(
  request: NextRequest,
  run: (player: Player) => Promise<object>,
): Promise<Response> {
  return answer(async () => {
    const player = await getPlayer(request);
    return player
      ? run(player)
      : refuse(401, "Pick a nickname first.", { code: NICKNAME_NEEDED });
  });
}

export function GET(request: NextRequest) {
  return asPlayer(request, async ({ ownerKey }) => ({
    holding: await getHolding(ownerKey),
  }));
}

/** The text to sign: for the player asking, or for the ticket in a link. */
export async function POST(request: NextRequest) {
  const parsed = askSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(422, TOO_OLD);
  const { ticket } = parsed.data;
  if (ticket === undefined) {
    return asPlayer(request, async (player) => createTicket(player));
  }
  return answer(async () => {
    const opened = openTicket(ticket);
    if (!opened) return refuse(410, TOO_OLD);
    return { ticket, name: opened.name, message: opened.message };
  });
}

/** The signed text. The ticket says who the player is, not the browser. */
export async function PUT(request: NextRequest) {
  const parsed = proofSchema.safeParse(await request.json().catch(() => null));
  return answer(async () => {
    if (!parsed.success) return refuse(422, "That is not a signature.");
    const { ticket, wallet, signature } = parsed.data;
    const opened = openTicket(ticket);
    if (!opened) return refuse(410, TOO_OLD);
    if (!hasSigned(wallet, opened.message, Buffer.from(signature, "base64"))) {
      return refuse(403, "The signature doesn't match. Try again.");
    }
    if (isTooSoon(opened.ownerKey)) return refuse(429, "One moment.");
    return { holding: await linkWallet(opened.ownerKey, wallet) };
  });
}

export function DELETE(request: NextRequest) {
  return asPlayer(request, async ({ ownerKey }) => {
    await unlinkWallet(ownerKey);
    return { holding: null };
  });
}
