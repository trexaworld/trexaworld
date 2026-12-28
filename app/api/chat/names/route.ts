import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";

import { getMessageAuthorName } from "@/lib/chatStore";
import { getOtherNames } from "@/lib/nicknameStore";

/** The other nicknames of whoever wrote a message; the same for everyone. */
export async function GET(request: NextRequest) {
  await connection();
  const id = z.uuid().safeParse(request.nextUrl.searchParams.get("id"));
  if (!id.success) {
    return NextResponse.json({ error: "Which message?" }, { status: 400 });
  }
  try {
    const name = await getMessageAuthorName(id.data);
    return NextResponse.json(
      name ? await getOtherNames(name) : { current: null, old: [] },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Try again in a moment." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
