import { NextResponse } from "next/server";
import { z } from "zod";
import { buildMobileOrderTrackingPayload } from "../_shared";
import { readSmallJson } from "@/lib/security/read-small-json";
import { subscribeOrderToMobilePush } from "@/lib/services/mobile-push.service";
import { createAdminClient } from "@/lib/supabase/admin";

const statusSchema = z.object({
  orderId: z.string().uuid(),
  trackingToken: z.string().regex(/^[a-zA-Z0-9_-]{20,256}$/),
  push: z.object({
    appVersion: z.string().trim().max(40).optional(),
    deviceId: z.string().trim().max(120).optional(),
    expoPushToken: z.string().trim().min(20).max(400),
    platform: z.string().trim().max(40).optional(),
  }).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readSmallJson(request);
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid-tracking" }, { status: 400 });
  }

  const supabase = createAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "service-role-required" }, { status: 500 });
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id,restaurant_id")
    .eq("id", parsed.data.orderId)
    .eq("tracking_token", parsed.data.trackingToken)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "order-not-found" }, { status: 404 });
  }

  const payload = await buildMobileOrderTrackingPayload({
    orderId: order.id,
    restaurantId: order.restaurant_id,
    supabase,
    trackingToken: parsed.data.trackingToken,
  });

  if (!payload) {
    return NextResponse.json({ error: "order-not-found" }, { status: 404 });
  }

  if (parsed.data.push) {
    await subscribeOrderToMobilePush({
      ...parsed.data.push,
      customerPhone: payload.order.customerPhone,
      orderId: order.id,
      restaurantId: order.restaurant_id,
    }, supabase);
  }

  return NextResponse.json(payload, { headers: { "Cache-Control": "private, no-store" } });
}
