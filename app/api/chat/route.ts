import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import { sharedFor } from "@/lib/cacheHeaders";
import {
  CHAT_REJECTION_TEXT,
  checkChatText,
  cleanChatText,
} from "@/lib/chatFilter";
import {
  CHAT_MAX_LENGTH,
  NICKNAME_NEEDED,
} from "@/lib/chatLimits";
import { listChatMessages, postChatMessage } from "@/lib/chatStore";
import { withNotices } from "@/lib/notices";
import { announce } from "@/lib/liveServer";
import { detectNetworkIdentity } from "@/lib/networkIdentity";
import { getPlayer } from "@/lib/nicknameStore";

const NO_STORE = { "Cache-Control": "no-store" };

const bodySchema = z.object({
  body: z.string().max(1_000),
  countryCode: z.string().max(3).nullish(),
});

const POST_ERRORS = {
  banned: [403, "You can't post in this chat."],
  slow: [429, "One message every few seconds. Breathe."],
  unavailable: [503, "Chat is overwhelmed. Try again in a moment."],
} as const;

/** The same list for everyone, so the CDN can answer while chat is busy. */
export async function GET() {
  await connection();
  return NextResponse.json(
    { messages: withNotices(await listChatMessages()) },
    { headers: sharedFor(2, 4) },
  );
}

export async function POST(request: NextRequest) {
  await connection();
  const fail = (status: number, error: string) =>
    NextResponse.json({ error }, { status, headers: NO_STORE });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "That message didn't make sense.");

  const body = cleanChatText(parsed.data.body, CHAT_MAX_LENGTH);
  const rejection = checkChatText(body);
  if (rejection) return fail(422, CHAT_REJECTION_TEXT[rejection]);

  const player = await getPlayer(request).catch(() => undefined);
  const name = player && player.name;
  if (name === undefined) return fail(...POST_ERRORS.unavailable);
  if (name === null) {
    return NextResponse.json(
      { error: "Pick a nickname first.", code: NICKNAME_NEEDED },
      { status: 401, headers: NO_STORE },
    );
  }

  const { voterKey } = await detectNetworkIdentity(request);
  const result = await postChatMessage({
    authorKey: voterKey,
    name,
    countryCode: getCountryByCode(parsed.data.countryCode ?? "")?.code ?? null,
    body,
  });

  if (!result.ok) {
    const [status, error] = POST_ERRORS[result.reason];
    return fail(status, error);
  }
  announce({ chat: [result.message] });
  return NextResponse.json({ message: result.message }, { headers: NO_STORE });
}
