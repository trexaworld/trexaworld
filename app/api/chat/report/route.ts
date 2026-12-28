import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { reportChatMessage } from "@/lib/chatStore";
import { detectNetworkIdentity } from "@/lib/networkIdentity";

const bodySchema = z.object({ messageId: z.uuid() });

export async function POST(request: NextRequest) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const { voterKey } = await detectNetworkIdentity(request);
  const ok = await reportChatMessage(parsed.data.messageId, voterKey);
  return NextResponse.json({ ok }, { status: ok ? 200 : 503 });
}
