import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cartSchema, resolveCart } from "@/app/api/mobile/pos/_cart";
import { PosError } from "@/app/api/mobile/pos/_shared";
import { insideCheckoutRadius } from "@/lib/live-checkout/proximity";
import type { CartSelection, LiveCart, LiveItem, LivePayment, LiveSettings } from "@/lib/live-checkout/types";
import { bankOrderPaymentService, safeBankError } from "@/lib/services/bank-qr.service";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database.types";

export const maxDuration = 60;

type Context = { params: Promise<{ restaurantId: string }> };
type Session = Database["public"]["Tables"]["live_checkout_sessions"]["Row"];
type Settings = Database["public"]["Tables"]["live_checkout_settings"]["Row"];
const uuid = z.string().uuid();
const edits = cartSchema.min(0).max(30);
const operation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("validate"), code: uuid, latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), accuracy: z.number().positive().max(10_000) }),
  z.object({ action: z.literal("start"), items: edits.min(1) }),
  z.object({ action: z.enum(["edit", "staff-edit"]), id: uuid, version: z.number().int().positive(), items: edits, name: z.string().trim().max(60) }),
  z.object({ action: z.enum(["ready", "review", "confirm", "cancel", "staff-cancel"]), id: uuid, version: z.number().int().positive(), name: z.string().trim().max(60).optional(), email: z.email().max(254).optional() }),
  z.object({ action: z.enum(["bank-qr", "verify-payment", "staff-verify-payment"]), id: uuid, version: z.number().int().positive() }),
  z.object({
    action: z.literal("settings"), enabled: z.boolean(), radius: z.number().int().min(25).max(500),
    capacity: z.number().int().min(1).max(500), idle: z.number().int().min(5).max(60),
    cutoff: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    timezone: z.string().max(60).refine((value) => {
      try { new Intl.DateTimeFormat("es", { timeZone: value }); return true; } catch { return false; }
    }),
  }),
]);

function response(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

const errors: Record<string, [string, number]> = {
  "live-disabled": ["Pedidos en vivo está desactivado en esta sucursal.", 403],
  "live-forbidden": ["Tu cuenta no tiene permiso para esta acción.", 403],
  "live-capacity": ["La caja está atendiendo muchos pedidos. Intenta en unos minutos.", 429],
  "live-version": ["El pedido cambió. Revisa la versión actual antes de continuar.", 409],
  "live-price-changed": ["Cambió el precio. Actualiza el carrito y solicita otra confirmación.", 409],
  "no-open-session": ["Abre la caja antes de cobrar.", 409],
  "bank-connection-unavailable": ["Banco Económico no está habilitado para cobros QR en esta sucursal.", 409],
  "bank-order-ineligible": ["Este pedido no está disponible para cobrar o cancelar por QR.", 409],
  "bank-operation-busy": ["El banco está verificando el pago. Espera un momento y vuelve a consultar.", 409],
  "PGRST205": ["Pedidos en vivo todavía no está instalado en la base de datos.", 503],
  "product-not-found": ["Un producto dejó de estar disponible.", 409],
  "product-configuration": ["Revisa las variantes y complementos del carrito.", 409],
};

function failure(error: unknown) {
  if (error instanceof PosError) return response({ error: error.message }, error.status);
  const message = error && typeof error === "object" && "message" in error ? String(error.message) : "";
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  const known = errors[message] ?? errors[code] ?? errors[safeBankError(error)];
  if (known) return response({ error: known[0] }, known[1]);
  console.error("live-checkout", { code: error && typeof error === "object" && "code" in error ? error.code : "unknown" });
  return response({ error: "No pudimos completar la operación. Intenta nuevamente." }, 500);
}

function checkoutAdmin() {
  const admin = createAdminClient();
  if (!admin) throw new PosError("Pedidos en vivo no está disponible.", 503);
  return admin;
}

function safeCart(cart: Session, guest = false): LiveCart {
  return {
    id: cart.id, code: cart.code, name: cart.customer_name, status: cart.status,
    version: cart.version, items: cart.items as LiveItem[], total: cart.total,
    lastActivity: cart.last_activity_at, expiresAt: cart.expires_at,
    ...(guest ? { topic: "live-checkout-guest:" + cart.broadcast_key } : {}),
    ...(cart.order_id ? { orderId: cart.order_id } : {}),
  };
}

function safeSettings(row: Settings | null): LiveSettings {
  return {
    enabled: row?.enabled ?? false, radius: row?.radius_m ?? 150, capacity: row?.max_sessions ?? 50,
    idle: row?.idle_minutes ?? 30, timezone: row?.business_timezone ?? "America/La_Paz",
    cutoff: row?.daily_cutoff.slice(0, 5) ?? "00:00",
  };
}

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function signGrant(restaurantId: string, token: string, expiry: number, code: string) {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update(`live-checkout:${restaurantId}:${token}:${expiry}:${code}`).digest("hex");
}

function validGrant(request: NextRequest, restaurantId: string, token: string, code: string) {
  const grant = request.cookies.get("yopido_live_grant")?.value ?? "";
  const [expiry, signature] = grant.split(".");
  return /^\d{13}$/.test(expiry) && Number(expiry) > Date.now() && /^[a-f0-9]{64}$/.test(signature ?? "")
    && timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(signGrant(restaurantId, token, Number(expiry), code), "hex"));
}

async function requireStaff(restaurantId: string, manage = false) {
  const client = await createClient();
  const { data, error } = await client.rpc("live_checkout_staff", { p_restaurant_id: restaurantId, p_manage: manage });
  if (error) throw error;
  if (!data) throw new Error("live-forbidden");
  return client;
}

function comparableItems(items: LiveItem[]) {
  return JSON.stringify(items.map((item) => [
    item.productId, item.variantId ?? null, [...item.optionIds].sort(), item.quantity, item.notes ?? "",
    item.name, item.price, item.details ?? "",
  ]));
}

async function priceCart(admin: ReturnType<typeof checkoutAdmin>, restaurantId: string, items: CartSelection[]) {
  const resolved = await resolveCart({ client: admin }, restaurantId, items);
  const priced = items.map((item, index) => ({
    ...item, name: resolved[index].product_name, price: resolved[index].unit_price,
    details: resolved[index].notes,
  }));
  return { items: priced as Json, total: Math.round(resolved.reduce((sum, item) => sum + item.subtotal, 0) * 100) / 100 };
}

async function findBankOrder(admin: ReturnType<typeof checkoutAdmin>, restaurantId: string, orderId: string) {
  const { data, error } = await admin.from("orders").select("id,tracking_token").eq("id", orderId)
    .eq("restaurant_id", restaurantId).eq("payment_method", "qr").single();
  if (error) throw error;
  return data;
}

function paymentPreview(payment: Awaited<ReturnType<typeof bankOrderPaymentService.get>>): LivePayment {
  return {
    status: payment.status,
    image: "image" in payment ? payment.image : undefined,
    applicationState: "applicationState" in payment ? payment.applicationState : undefined,
  };
}

async function bankAvailable(admin: ReturnType<typeof checkoutAdmin>, restaurantId: string) {
  const { data, error } = await admin.from("restaurant_settings").select("currency").eq("restaurant_id", restaurantId).maybeSingle();
  if (error) throw error;
  return bankOrderPaymentService.availableForRestaurant(restaurantId, data?.currency ?? "BOB");
}

export async function GET(request: NextRequest, context: Context) {
  try {
    const { restaurantId } = await context.params;
    if (!uuid.safeParse(restaurantId).success) return response({}, 404);
    const admin = checkoutAdmin();
    const now = new Date().toISOString();

    if (request.nextUrl.searchParams.get("staff") === "1") {
      const staff = await requireStaff(restaurantId);
      const [permission, settings, sessions] = await Promise.all([
        staff.rpc("live_checkout_staff", { p_restaurant_id: restaurantId, p_manage: true }),
        admin.from("live_checkout_settings").select("*").eq("restaurant_id", restaurantId).maybeSingle(),
        admin.from("live_checkout_sessions").select("*").eq("restaurant_id", restaurantId)
          .in("status", ["building", "ready", "reviewed", "confirmed", "awaiting_payment"]).gt("expires_at", now)
          .order("last_activity_at", { ascending: false }).limit(500),
      ]);
      if (permission.error || settings.error || sessions.error) throw permission.error ?? settings.error ?? sessions.error;
      return response({
        carts: sessions.data.map((cart) => safeCart(cart)),
        settings: safeSettings(settings.data), canManage: permission.data,
        entryCode: settings.data?.enabled ? settings.data.entry_code : null,
      });
    }

    const token = request.cookies.get("yopido_live_browser")?.value;
    if (!token) return response({ cart: null, admitted: false });
    const [session, settings] = await Promise.all([
      admin.from("live_checkout_sessions").select("*").eq("restaurant_id", restaurantId)
        .eq("browser_hash", hash(token)).gt("expires_at", now)
        .order("last_activity_at", { ascending: false }).limit(1).maybeSingle(),
      admin.from("live_checkout_settings").select("enabled,entry_code").eq("restaurant_id", restaurantId).maybeSingle(),
    ]);
    if (session.error || settings.error) throw session.error ?? settings.error;
    const cart = session.data ? safeCart(session.data, true) : null;
    let payment: LivePayment | undefined;
    if (session.data?.status === "awaiting_payment" && session.data.order_id) {
      const order = await findBankOrder(admin, restaurantId, session.data.order_id);
      payment = paymentPreview(await bankOrderPaymentService.get(order.id, order.tracking_token));
    }
    return response({ cart, payment, enabled: settings.data?.enabled ?? false, admitted: !!settings.data?.enabled && validGrant(request, restaurantId, token, settings.data.entry_code) });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest, context: Context) {
  try {
    const { restaurantId } = await context.params;
    if (!uuid.safeParse(restaurantId).success) return response({}, 404);
    const origin = request.headers.get("origin");
    if (!origin || (origin !== request.nextUrl.origin && new URL(origin).host !== request.headers.get("host"))) {
      throw new Error("live-forbidden");
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) return response({ error: "Formato inválido." }, 415);
    const raw = await request.text();
    if (raw.length > 72_000) return response({ error: "El carrito excede el tamaño permitido." }, 413);
    const parsed = operation.safeParse(JSON.parse(raw));
    if (!parsed.success) return response({ error: "Revisa los datos del pedido." }, 400);
    const input = parsed.data;
    const admin = checkoutAdmin();
    const isStaff = ["settings", "review", "bank-qr", "staff-verify-payment", "staff-edit", "staff-cancel"].includes(input.action);
    const staff = isStaff ? await requireStaff(restaurantId, input.action === "settings") : null;

    if (input.action === "settings") {
      const { data: branch, error: branchError } = await admin.from("restaurants")
        .select("is_public,status,latitude,longitude,deleted_at").eq("id", restaurantId).maybeSingle();
      if (branchError) throw branchError;
      if (input.enabled && (!branch?.is_public || branch.status !== "active" || branch.deleted_at || branch.latitude == null || branch.longitude == null)) {
        throw new PosError("Publica la sucursal y guarda su ubicación en el mapa antes de activar el QR.");
      }
      if (input.enabled && !await bankAvailable(admin, restaurantId)) throw new Error("bank-connection-unavailable");
      const { error } = await admin.from("live_checkout_settings").upsert({
        restaurant_id: restaurantId, enabled: input.enabled, radius_m: input.radius, max_sessions: input.capacity,
        idle_minutes: input.idle, business_timezone: input.timezone, daily_cutoff: input.cutoff,
      });
      if (error) throw error;
      return response({ ok: true });
    }

    const token = request.cookies.get("yopido_live_browser")?.value;
    const settingsResult = await admin.from("live_checkout_settings").select("*").eq("restaurant_id", restaurantId).maybeSingle();
    if (settingsResult.error) throw settingsResult.error;
    const settings = settingsResult.data;
    if (!settings?.enabled && !["cancel", "staff-cancel", "verify-payment", "staff-verify-payment", "bank-qr"].includes(input.action)) throw new Error("live-disabled");

    if (input.action === "validate") {
      const limit = await consumeRateLimit({ scope: "live-checkout-admission", identity: restaurantId, maxAttempts: 120, windowSeconds: 60, blockSeconds: 30 });
      if (!limit.allowed) throw new PosError("Intenta validar tu ubicación en un momento.", 429);
      if (!settings || input.code !== settings.entry_code) throw new PosError("El QR presencial no es válido.", 403);
      const { data: branch, error } = await admin.from("restaurants").select("status,is_public,latitude,longitude,deleted_at").eq("id", restaurantId).maybeSingle();
      if (error) throw error;
      if (!branch?.is_public || branch.status !== "active" || branch.deleted_at || branch.latitude == null || branch.longitude == null) {
        throw new Error("live-disabled");
      }
      if (!insideCheckoutRadius({ latitude: branch.latitude, longitude: branch.longitude }, input, settings.radius_m)) {
        throw new PosError("No pudimos confirmar que estás cerca de la sucursal. Activa la ubicación precisa e inténtalo de nuevo.", 403);
      }
      const browser = token && /^[a-f0-9]{64}$/.test(token) ? token : randomBytes(32).toString("hex");
      const expiry = Date.now() + 10 * 60_000;
      const result = response({ admitted: true });
      const options = { path: `/api/live-checkout/${restaurantId}`, httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production" };
      result.cookies.set("yopido_live_browser", browser, { ...options, maxAge: 24 * 60 * 60 });
      result.cookies.set("yopido_live_grant", `${expiry}.${signGrant(restaurantId, browser, expiry, settings.entry_code)}`, { ...options, maxAge: 600 });
      return result;
    }

    if (!staff && !token) throw new PosError("Valida tu acceso desde el QR presencial.", 403);
    const browserHash = token ? hash(token) : "";
    if (!staff) {
      const limit = await consumeRateLimit({ scope: "live-checkout-edit", identity: browserHash, maxAttempts: 90, windowSeconds: 60, blockSeconds: 15, perAddress: false });
      if (!limit.allowed) throw new PosError("Espera un momento antes de cambiar el carrito.", 429);
    }

    if (input.action === "start") {
      if (!token || !settings || !validGrant(request, restaurantId, token, settings.entry_code)) throw new PosError("Vuelve a validar tu ubicación.", 403);
      const priced = await priceCart(admin, restaurantId, input.items);
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error } = await admin.rpc("start_live_checkout", {
          p_restaurant_id: restaurantId, p_browser_hash: browserHash, p_items: priced.items, p_total: priced.total,
          p_name: "", p_code: randomBytes(3).toString("hex").toUpperCase(),
        });
        if (error?.code === "23505") continue;
        if (error) throw error;
        return response({ cart: safeCart(data, true) });
      }
      throw new Error("live-version");
    }

    const query = admin.from("live_checkout_sessions").select("*").eq("restaurant_id", restaurantId).eq("id", input.id);
    const session = await (staff ? query : query.eq("browser_hash", browserHash)).maybeSingle();
    if (session.error) throw session.error;
    const cart = session.data;
    if (!cart) throw new Error("live-version");

    if (input.action === "bank-qr" && staff) {
      if (cart.status === "completed") return response({ cart: safeCart(cart) });
      if (cart.status !== "confirmed" && cart.status !== "awaiting_payment") throw new Error("live-version");
      const limit = await consumeRateLimit({ scope: "live-checkout-bank-qr", identity: cart.id, maxAttempts: 10, windowSeconds: 60, blockSeconds: 30, perAddress: false });
      if (!limit.allowed) throw new Error("bank-operation-busy");
      let orderId = cart.order_id;
      if (!orderId) {
        if (cart.status !== "confirmed" || cart.version !== input.version) throw new Error("live-version");
        if (!settings?.enabled) throw new Error("live-disabled");
        if (!await bankAvailable(admin, restaurantId)) throw new Error("bank-connection-unavailable");
        const priced = await priceCart(admin, restaurantId, cart.items as LiveItem[]);
        if (priced.total !== cart.total) throw new Error("live-price-changed");
        const reservation = await staff.rpc("reserve_live_checkout_payment", {
          p_restaurant_id: restaurantId, p_session_id: cart.id, p_version: input.version,
        });
        if (reservation.error) throw reservation.error;
        orderId = reservation.data;
      }
      const order = await findBankOrder(admin, restaurantId, orderId);
      const existing = await bankOrderPaymentService.get(order.id, order.tracking_token);
      const payment = settings?.enabled && existing.status === "not_created"
        ? await bankOrderPaymentService.generate(order.id, order.tracking_token) : existing;
      return response({ payment: paymentPreview(payment) });
    }

    if (input.action === "verify-payment" || input.action === "staff-verify-payment" || (cart.status === "awaiting_payment" && input.action === "staff-cancel")) {
      if (cart.status !== "awaiting_payment" || !cart.order_id) throw new Error("live-version");
      const limit = await consumeRateLimit({ scope: "live-checkout-bank-check", identity: cart.id, maxAttempts: 8, windowSeconds: 60, blockSeconds: 30, perAddress: false });
      if (!limit.allowed) throw new Error("bank-operation-busy");
      const order = await findBankOrder(admin, restaurantId, cart.order_id);
      if (input.action === "staff-cancel") {
        await bankOrderPaymentService.abandonCheckout(order.id, order.tracking_token);
        return response({ cart: safeCart({ ...cart, status: "cancelled", version: cart.version + 1 }) });
      }
      const payment = await bankOrderPaymentService.verify(order.id, order.tracking_token);
      if (payment.status === "paid") after(() => bankOrderPaymentService.activateVerifiedCheckout(order.id, order.tracking_token));
      return response({ payment: { ...paymentPreview(payment), verificationPending: "verificationPending" in payment && payment.verificationPending } });
    }

    const now = new Date().toISOString();
    if (cart.expires_at <= now || cart.version !== input.version || ["awaiting_payment", "cancelled", "completed"].includes(cart.status)) {
      throw new Error("live-version");
    }

    let patch: Partial<Session>;
    if (input.action === "cancel" || input.action === "staff-cancel" || ("items" in input && !input.items.length)) {
      patch = { status: "cancelled", expires_at: new Date(Date.now() + 60_000).toISOString() };
    } else if ("items" in input) {
      const priced = await priceCart(admin, restaurantId, input.items);
      const status = cart.status === "building" ? "building" : "ready";
      if (cart.status === status && cart.customer_name === input.name && cart.total === priced.total
        && comparableItems(cart.items as LiveItem[]) === comparableItems(priced.items as LiveItem[])) {
        return response({ cart: safeCart(cart, !staff) });
      }
      patch = { ...priced, customer_name: input.name, status };
    } else {
      const next = input.action === "ready" && cart.status === "building" ? "ready"
        : input.action === "review" && cart.status === "ready" ? "reviewed"
        : input.action === "confirm" && cart.status === "reviewed" ? "confirmed" : null;
      if (!next) throw new Error("live-version");
      const priced = await priceCart(admin, restaurantId, cart.items as LiveItem[]);
      patch = {
        ...priced, status: next === "confirmed" && priced.total !== cart.total ? "ready" : next,
        ...(input.action === "ready" && "name" in input ? {
          customer_name: input.name ?? cart.customer_name,
          customer_email: input.email ?? null,
        } : {}),
      };
    }

    if (!patch.expires_at && settings) {
      const expiry = await admin.rpc("live_checkout_expiry", { p_settings: settings, p_now: now });
      if (expiry.error) throw expiry.error;
      patch.expires_at = expiry.data;
    }
    const { data, error } = await admin.from("live_checkout_sessions").update({
      ...patch, version: cart.version + 1, last_activity_at: now,
    }).eq("restaurant_id", restaurantId).eq("id", cart.id).eq("version", cart.version)
      .gt("expires_at", now).select("*").maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("live-version");
    return response({ cart: safeCart(data, !staff) });
  } catch (error) {
    if (error instanceof SyntaxError) return response({ error: "Formato inválido." }, 400);
    return failure(error);
  }
}
