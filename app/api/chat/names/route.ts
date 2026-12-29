import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { sharedFor } from "@/lib/cacheHeaders";
import { getMessageAuthorName } from "@/lib/chatStore";
import { getOtherNames } from "@/lib/nicknameStore";

/** The other nicknames of a player or of whoever wrote a message; the same for everyone. */
export async function GET(request: NextRequest) {
  await connection();
  const { searchParams } = request.nextUrl;
  const id = z.uuid().safeParse(searchParams.get("id"));
  const asked = z.string().min(1).max(40).safeParse(searchParams.get("name"));
  if (!id.success && !asked.success) {
    return NextResponse.json({ error: "Who?" }, { status: 400 });
  }
  try {
    const name = id.success ? await getMessageAuthorName(id.data) : asked.data;
    return NextResponse.json(
      name ? await getOtherNames(name) : { current: null, old: [] },
      { headers: sharedFor(60, 60) },
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Try again in a moment." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
