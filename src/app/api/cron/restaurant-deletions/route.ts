import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processDueRestaurantDeletions } from "@/lib/services/restaurant-deletion.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  const secret = process.env.RESTAURANT_DELETION_WORKER_SECRET;
  const timestamp = request.headers.get("x-deletion-time");
  const signature = request.headers.get("x-deletion-signature");
  if (!secret || !timestamp || !/^\d{10,11}$/.test(timestamp) || !signature || !/^[a-f0-9]{64}$/.test(signature)
    || Math.abs(Date.now() / 1000 - Number(timestamp)) > 120) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const expected = createHmac("sha256", secret).update(`restaurant-deletion-v1:${timestamp}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await processDueRestaurantDeletions(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "deletion-worker-failed" }, { status: 500 });
  }
}
