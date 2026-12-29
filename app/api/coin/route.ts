import { NextResponse, connection } from "next/server";

import { sharedFor } from "@/lib/cacheHeaders";
import { getCoinStats } from "@/lib/coinStore";

export async function GET() {
  await connection();
  const stats = await getCoinStats();
  return NextResponse.json(
    { stats },
    {
      status: stats ? 200 : 503,
      headers: stats ? sharedFor(10, 30) : { "Cache-Control": "no-store" },
    },
  );
}
