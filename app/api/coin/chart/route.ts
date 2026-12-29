import { NextResponse, connection } from "next/server";

import { sharedFor } from "@/lib/cacheHeaders";
import { getCoinCharts } from "@/lib/coinStore";

export async function GET() {
  await connection();
  const charts = await getCoinCharts();
  const isComplete = Object.values(charts).every(Boolean);
  return NextResponse.json(
    { charts },
    {
      headers: isComplete
        ? sharedFor(60, 300)
        : { "Cache-Control": "no-store" },
    },
  );
}
