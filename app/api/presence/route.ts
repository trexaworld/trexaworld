import { NextRequest, connection } from "next/server";

import { touchVisitor } from "@/lib/presenceStore";
import { cleanVisitorId } from "@/lib/visitorId";

const BOTS =
  /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|curl|wget|python/i;

/** A page saying it is still open. Bots are never counted. */
export async function POST(request: NextRequest) {
  await connection();
  const id = cleanVisitorId(await request.text().catch(() => ""));
  if (id && !BOTS.test(request.headers.get("user-agent") ?? "bot")) {
    await touchVisitor(id);
  }
  return new Response(null, { status: 204 });
}
