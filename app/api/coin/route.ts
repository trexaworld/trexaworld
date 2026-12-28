import { NextResponse, connection } from "next/server";

import { getCoinStats } from "@/lib/coinStore";

export async function GET() {
  await connection();
  const stats = await getCoinStats();
  return NextResponse.json(
    { stats },
    {
      status: stats ? 200 : 503,
      headers: {
        "Cache-Control": stats
          ? "public, max-age=0, s-maxage=10, stale-while-revalidate=30"
          : "no-store",
      },
    },
  );
}
