import { NextResponse, connection } from "next/server";

import { getCoinCharts } from "@/lib/coinStore";

export async function GET() {
  await connection();
  const charts = await getCoinCharts();
  const isComplete = Object.values(charts).every(Boolean);
  return NextResponse.json(
    { charts },
    {
      headers: {
        "Cache-Control": isComplete
          ? "public, max-age=0, s-maxage=60, stale-while-revalidate=300"
          : "no-store",
      },
    },
  );
}
