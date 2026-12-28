import { NextRequest, connection } from "next/server";

import { removeVisitor } from "@/lib/presenceStore";
import { cleanVisitorId } from "@/lib/visitorId";

/** Sent as the page closes, so "online" drops right away. */
export async function POST(request: NextRequest) {
  await connection();
  const id = cleanVisitorId(await request.text().catch(() => ""));
  if (id) await removeVisitor(id);
  return new Response(null, { status: 204 });
}
