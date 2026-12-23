import { NextResponse } from "next/server";
import { processDueRestaurantDeletions } from "@/lib/services/restaurant-deletion.service";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await processDueRestaurantDeletions());
  } catch {
    return NextResponse.json({ error: "deletion-worker-failed" }, { status: 500 });
  }
}
