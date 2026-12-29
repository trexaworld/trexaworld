import { NextRequest, NextResponse, connection } from "next/server";

import { getCountryByCode } from "@/data/countries";
import { sharedFor } from "@/lib/cacheHeaders";
import { NO_STORE, refuse } from "@/lib/player";
import { getTopAttackers } from "@/lib/voteStore";

/** Who attacked most for a country this hour. The same for everyone. */
export async function GET(request: NextRequest) {
  await connection();
  const country = getCountryByCode(request.nextUrl.searchParams.get("country") ?? "");
  if (!country) return refuse(400, "Pick a country to fight for.");
  const top = await getTopAttackers(country.code);
  return NextResponse.json({ top: top ?? [] }, {
    status: top ? 200 : 503,
    headers: top ? sharedFor(15, 30) : NO_STORE,
  });
}
