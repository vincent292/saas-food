import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { getPublicTable } from "@/lib/services/table-service.service";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" };
export async function GET(request: Request) {
  const input = z.object({ restaurantSlug: z.string().regex(/^[a-z0-9-]{1,150}$/), tableCode: z.string().regex(/^[a-f0-9]{64}$/) }).safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!input.success) return NextResponse.json({ error: "table-unavailable" }, { status: 404, headers });
  const limit = await consumeRateLimit({ scope: "table-qr-lookup", identity: "lookup", maxAttempts: 60, windowSeconds: 60, blockSeconds: 60 });
  if (!limit.allowed) return NextResponse.json({ error: "table-lookup-cooldown" }, { status: 429, headers });
  try { return NextResponse.json(await getPublicTable(input.data.restaurantSlug, input.data.tableCode), { headers }); }
  catch { return NextResponse.json({ error: "table-unavailable" }, { status: 404, headers }); }
}
