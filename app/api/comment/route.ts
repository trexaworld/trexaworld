import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getCountryByCode } from "@/data/countries";
import {
  BOOST_PACE_SECONDS,
  COMMENT_MAX_LENGTH,
  isRealComment,
} from "@/lib/boost";
import { forgetComment, getBoost, rememberComment, startBoost } from "@/lib/boostStore";
import { CHAT_REJECTION_TEXT, checkChatText, cleanChatText } from "@/lib/chatFilter";
import { postChatMessage } from "@/lib/chatStore";
import { ANSWER_PREFIX } from "@/lib/readyAnswers";
import { announce } from "@/lib/liveServer";
import { DESK_IS_DOWN, identifyPlayer, NO_STORE, refuse } from "@/lib/player";
import { shortenWait } from "@/lib/voteStore";

const bodySchema = z.object({
  body: z.string().max(1_000),
  countryCode: z.string().trim().min(2).max(3),
});

/**
 * Why Anthropic is Misanthropic, as they wrote it under the post on X, for the chat and a faster pace. X tells
 * nobody for free who commented, so the site takes their word for it.
 */
export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const country = parsed.success && getCountryByCode(parsed.data.countryCode);
  if (!parsed.success || !country) return refuse(400, "That message didn't make sense.");

  const body = cleanChatText(parsed.data.body, COMMENT_MAX_LENGTH);
  const rejection = checkChatText(body);
  if (rejection) return refuse(422, CHAT_REJECTION_TEXT[rejection]);
  if (!isRealComment(body)) return refuse(422, "Write a little more.");

  // The same checks as for an attack, so a bot gets nothing here either.
  const player = await identifyPlayer(request, country.code);
  if (player instanceof Response) return player;
  try {
    const boost = await getBoost(player.ownerKey);
    if (boost) return refuse(409, "You are fast already.", { boost });
    if (!(await rememberComment(player.ownerKey, body))) {
      return refuse(409, "You said that before. Think of something new.");
    }
    const posted = await postChatMessage({
      authorKey: player.connectionKey,
      name: player.name,
      countryCode: country.code,
      body: `${ANSWER_PREFIX}${body}`,
    });
    if (!posted.ok) {
      await forgetComment(player.ownerKey, body);
      return posted.reason === "banned"
        ? refuse(403, "You can't post in this chat.")
        : posted.reason === "slow"
          ? refuse(429, "One message every few seconds. Breathe.")
          : refuse(503, DESK_IS_DOWN);
    }
    announce({ chat: [posted.message] });
    const started = await startBoost(player.ownerKey);
    // Felt at once: the wait they are in gets as short as the next ones.
    const nextAt = started && (await shortenWait(player, BOOST_PACE_SECONDS));
    return NextResponse.json(
      { boost: started, message: posted.message, nextAt: nextAt ?? undefined },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[comment]", error);
    return refuse(503, DESK_IS_DOWN);
  }
}
