import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import { ANSWER_MAX_LENGTH, ANSWER_PACE_SECONDS, isRealAnswer } from "@/lib/boost";
import { CHAT_REJECTION_TEXT, checkChatText, cleanChatText } from "@/lib/chatFilter";
import { postChatMessage } from "@/lib/chatStore";
import { COOLDOWN_SECONDS } from "@/lib/complaints";
import { isHolder } from "@/lib/holderStore";
import { forgetAnswer, getBoost, rememberAnswer, startAnswerBoost } from "@/lib/inviteStore";
import { announce } from "@/lib/liveServer";
import { DESK_IS_DOWN, identifyPlayer, NO_STORE, refuse, ROUND_IS_SPENT } from "@/lib/player";
import { getRound } from "@/lib/rounds";
import { getAttacksLeft, shortenWait } from "@/lib/voteStore";

const bodySchema = z.object({
  body: z.string().max(1_000),
  countryCode: z.string().trim().min(2).max(3),
});

/** Why Anthropic is Misanthropic, in their own words, for a faster pace. */
export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const country = parsed.success && getCountryByCode(parsed.data.countryCode);
  if (!parsed.success || !country) return refuse(400, "That message didn't make sense.");

  const body = cleanChatText(parsed.data.body, ANSWER_MAX_LENGTH);
  const rejection = checkChatText(body);
  if (rejection) return refuse(422, CHAT_REJECTION_TEXT[rejection]);
  if (!isRealAnswer(body)) return refuse(422, "Write a little more.");

  // The same checks as for an attack, so a bot gets nothing here either.
  const player = await identifyPlayer(request, country.code);
  if (player instanceof Response) return player;
  try {
    const [isHolding, boost, attacksLeft] = await Promise.all([
      isHolder(player.ownerKey),
      getBoost(player.ownerKey),
      getAttacksLeft(player),
    ]);
    if (attacksLeft === 0) {
      return refuse(429, ROUND_IS_SPENT, { nextAt: getRound().endsAt });
    }
    if (isHolding || boost) return refuse(409, "You are fast already.", { boost });
    if (!(await rememberAnswer(player.ownerKey, body))) {
      return refuse(409, "You said that before. Think of something new.");
    }
    const posted = await postChatMessage({
      authorKey: player.connectionKey,
      name: player.name,
      countryCode: country.code,
      body: `⚡ Anthropic = Misanthropic: ${body}`,
    });
    if (!posted.ok) {
      await forgetAnswer(player.ownerKey, body);
      return posted.reason === "banned"
        ? refuse(403, "You can't post in this chat.")
        : posted.reason === "slow"
          ? refuse(429, "One message every few seconds. Breathe.")
          : refuse(503, DESK_IS_DOWN);
    }
    announce({ chat: [posted.message] });
    const started = await startAnswerBoost(player.ownerKey);
    // Felt at once: the wait they are in gets as short as the next ones.
    const nextAt =
      started && (await shortenWait(player.voterKey, COOLDOWN_SECONDS - ANSWER_PACE_SECONDS));
    return NextResponse.json(
      { boost: started, message: posted.message, nextAt: nextAt ?? undefined },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[answer]", error);
    return refuse(503, DESK_IS_DOWN);
  }
}
