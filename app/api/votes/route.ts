import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import { checkComplaintNote } from "@/lib/chatFilter";
import { listChatMessages } from "@/lib/chatStore";
import { COMPLAINT_REASON_IDS, OWN_REASON } from "@/lib/complaints";
import {
  DESK_IS_DOWN,
  identifyPlayer,
  NO_STORE,
  refuse,
  refuseTurn,
} from "@/lib/player";
import { fileComplaint, getWorldSnapshot, shortenAttackWait } from "@/lib/voteStore";

const bodySchema = z.object({
  countryCode: z.string().trim().min(2).max(3),
  reason: z.enum(COMPLAINT_REASON_IDS),
  note: z.string().max(1_000).nullish(),
});

/**
 * Nothing here depends on who asks, so the CDN answers nearly every visitor and
 * the database sees the same small load however many people are watching.
 */
export async function GET() {
  await connection();
  // The last messages travel along, so showing them costs no extra request.
  const [snapshot, messages] = await Promise.all([
    getWorldSnapshot(),
    listChatMessages().catch(() => []),
  ]);
  if (!snapshot) {
    return NextResponse.json(
      { error: DESK_IS_DOWN },
      { status: 503, headers: NO_STORE },
    );
  }
  return NextResponse.json({ ...snapshot, chat: messages.slice(-3) }, {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=3, stale-while-revalidate=6",
    },
  });
}

export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const country = parsed.success
    ? getCountryByCode(parsed.data.countryCode)
    : undefined;
  if (!parsed.success || !country) {
    return refuse(400, "Pick a country and a reason.");
  }

  let note: string | null = null;
  if (parsed.data.reason === OWN_REASON.id) {
    const checked = checkComplaintNote(parsed.data.note ?? "");
    if ("error" in checked) return refuse(422, checked.error);
    note = checked.note;
  }

  const player = await identifyPlayer(request, "complaint", country.code);
  if (player instanceof Response) return player;
  const result = await fileComplaint({
    ...player,
    reason: parsed.data.reason,
    note,
  });
  if ("error" in result) {
    return refuseTurn(result, "One complaint a minute. Breathe.");
  }
  const nextAttackAt = await shortenAttackWait(player.attackKey).catch(() => null);
  return NextResponse.json({ ...result, nextAttackAt }, { headers: NO_STORE });
}
