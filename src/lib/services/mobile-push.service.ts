import { posNotificationSound } from "@/lib/mobile-pos-notification";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/types/database.types";
import type { OrderStatus } from "@/types/order.types";
import type { SupabaseClient } from "@supabase/supabase-js";

type AdminClient = SupabaseClient<Database>;

type PushRegistration = {
  appVersion?: string;
  customerPhone?: string;
  deviceId?: string;
  expoPushToken: string;
  platform?: string;
};

type OrderStatusPushInput = {
  eventType?: "order_status" | "delivery_status";
  orderId: string;
  status: OrderStatus | "arrived";
};

type OrderPushRow = {
  order_id: string;
  restaurant_id: string;
  expo_push_token: string;
  customer_phone: string | null;
};

type RestaurantPosPushRow = {
  platform?: string | null;
  expo_push_token: string;
  user_id: string | null;
};

type ExpoPushTicket = {
  details?: { error?: string };
  id?: string;
  message?: string;
  status?: string;
};

type ExpoPushResponse = {
  data?: ExpoPushTicket[];
  errors?: Array<{ code?: string; message?: string }>;
};

const expoPushEndpoint = "https://exp.host/--/api/v2/push/send";

/** The durable staff inbox is authoritative; push is a best-effort wake-up. */
export async function sendTableServicePush(callId: string) {
  const db = createAdminClient();
  if (!db) return { ok: false, sent: 0 };
  const { data: call } = await db.from("table_service_calls").select("id,restaurant_id,table_id,assigned_waiter_id,created_at")
    .eq("id", callId).eq("status", "pending").is("notification_claimed_at", null).maybeSingle();
  if (!call || Date.parse(call.created_at) < Date.now() - 15 * 60000) return { ok: true, sent: 0 };
  const [registrations, memberships, table] = await Promise.all([
    db.from("restaurant_pos_push_tokens").select("expo_push_token,user_id,platform").eq("restaurant_id", call.restaurant_id)
      .eq("is_enabled", true).gte("last_seen_at", new Date(Date.now() - 90 * 86400000).toISOString()),
    db.from("restaurant_memberships").select("user_id,role").eq("restaurant_id", call.restaurant_id).eq("is_active", true),
    db.from("tables").select("name").eq("id", call.table_id).eq("restaurant_id", call.restaurant_id).maybeSingle(),
  ]);
  if (registrations.error || memberships.error || table.error) return { ok: false, sent: 0 };
  const allowed = new Set((memberships.data ?? []).filter(row => ["restaurant_admin", "cashier"].includes(row.role)).map(row => row.user_id));
  if (call.assigned_waiter_id && memberships.data?.some(row => row.user_id === call.assigned_waiter_id && row.role === "waiter")) {
    const shift = await db.from("admin_audit_logs").select("action").eq("restaurant_id", call.restaurant_id).eq("actor_user_id", call.assigned_waiter_id)
      .in("action", ["waiter_shift_opened", "waiter_shift_closed"]).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
    if (!shift.error && shift.data?.action === "waiter_shift_opened") allowed.add(call.assigned_waiter_id);
  }
  const permitted = (registrations.data ?? []).filter(row => row.user_id && allowed.has(row.user_id));
  const tokenPlatforms = new Map(permitted.map(row => [row.expo_push_token, row.platform]));
  const tokens = [...new Set(permitted.map(row => row.expo_push_token).filter(isExpoPushToken))];
  if (!tokens.length) return { ok: true, sent: 0 };
  // Atomic claim prevents a repeated customer tap from sending duplicate pushes.
  // Never blindly retry an ambiguous Expo timeout; the inbox remains visible.
  const claim = await db.from("table_service_calls").update({ notification_claimed_at: new Date().toISOString() })
    .eq("id", call.id).eq("status", "pending").is("notification_claimed_at", null).select("id").maybeSingle();
  if (claim.error || !claim.data) return { ok: !claim.error, sent: 0 };
  const title = `${table.data?.name ?? "Mesa"} solicita atención`;
  const body = "Un cliente está llamando al mesero. Confirma la atención en Mesas.";
  return sendExpoMessages(db, { title, body, eventType: "table_service_call", restaurantId: call.restaurant_id,
    messages: tokens.map(to => ({ to, title, body, priority: "high", sound: posNotificationSound(tokenPlatforms.get(to)), channelId: "pos-orders",
      data: { type: "table_service_call", restaurantId: call.restaurant_id, tableId: call.table_id, callId: call.id } })) });
}

const statusCopy: Record<OrderStatus | "arrived", { body: string; title: string }> = {
  accepted: {
    body: "El restaurante confirmo tu pedido.",
    title: "Pedido confirmado",
  },
  arrived: {
    body: "El rider recogio tu pedido y ya va en camino.",
    title: "Pedido en camino",
  },
  cancelled: {
    body: "El restaurante cancelo el pedido. Revisa el seguimiento para mas detalles.",
    title: "Pedido cancelado",
  },
  delivered: {
    body: "Tu pedido fue marcado como entregado. Gracias por pedir en yopido.shop.",
    title: "Pedido entregado",
  },
  pending: {
    body: "Recibimos tu pedido y lo enviamos al restaurante.",
    title: "Pedido recibido",
  },
  preparing: {
    body: "El equipo ya esta preparando tu pedido.",
    title: "Pedido en preparacion",
  },
  ready: {
    body: "Tu pedido esta listo. Revisa el seguimiento para continuar.",
    title: "Pedido listo",
  },
};

function isExpoPushToken(token: string) {
  return /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(token.trim());
}

function uniqueTokens(rows: OrderPushRow[]) {
  return Array.from(new Set(rows.map((row) => row.expo_push_token).filter(isExpoPushToken)));
}

async function sendExpoMessages(
  supabase: AdminClient,
  input: {
    body: string;
    eventType: string;
    messages: Array<Record<string, unknown> & { to: string }>;
    orderId?: string;
    restaurantId?: string;
    status?: string;
    title: string;
  },
) {
  if (!input.messages.length) return { ok: true, sent: 0 };

  try {
    const response = await fetch(expoPushEndpoint, {
      body: JSON.stringify(input.messages),
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    const responsePayload = (await response.json().catch(() => null)) as Json;
    const expoResponse = responsePayload as ExpoPushResponse | null;
    const tickets = Array.isArray(expoResponse?.data) ? expoResponse.data : [];
    const requestError = expoResponse?.errors
      ?.map((error) => [error.code, error.message].filter(Boolean).join(": "))
      .filter(Boolean)
      .join(" | ");

    await Promise.all(
      input.messages.map((message, index) => {
        const ticket = tickets[index] ?? null;
        return logPushAttempt(supabase, {
          body: input.body,
          errorMessage: ticket?.message ?? requestError,
          eventType: input.eventType,
          orderId: input.orderId,
          responsePayload,
          responseStatus: ticket?.status ?? `http_${response.status}`,
          restaurantId: input.restaurantId,
          status: input.status,
          ticketId: ticket?.id,
          title: input.title,
          token: message.to,
        });
      }),
    );

    const acceptedTokens = input.messages
      .filter((_message, index) => tickets[index]?.status === "ok")
      .map((message) => message.to);
    return {
      acceptedTokens,
      ok: response.ok && acceptedTokens.length === input.messages.length,
      sent: acceptedTokens.length,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "expo-push-failed";
    await Promise.all(
      input.messages.map((message) =>
        logPushAttempt(supabase, {
          body: input.body,
          errorMessage,
          eventType: input.eventType,
          orderId: input.orderId,
          restaurantId: input.restaurantId,
          status: input.status,
          title: input.title,
          token: message.to,
        }),
      ),
    );
    return { acceptedTokens: [], ok: false, sent: 0 };
  }
}

export async function unregisterRestaurantPosPushToken(
  input: { expoPushToken?: string; restaurantId?: string; userId: string },
  supabase = createAdminClient(),
) {
  if (!supabase) return { ok: false };
  let query = supabase
    .from("restaurant_pos_push_tokens")
    .update({ is_enabled: false, updated_at: new Date().toISOString() })
    .eq("user_id", input.userId);
  if (input.restaurantId) query = query.eq("restaurant_id", input.restaurantId);
  if (input.expoPushToken?.trim()) query = query.eq("expo_push_token", input.expoPushToken.trim());
  const { error } = await query;
  return { ok: !error };
}

export async function registerRestaurantPosPushToken(
  input: PushRegistration & { restaurantId: string; userId: string },
  supabase = createAdminClient(),
) {
  if (!supabase || !isExpoPushToken(input.expoPushToken)) return { ok: false };
  const now = new Date().toISOString();
  const { error } = await supabase.from("restaurant_pos_push_tokens").upsert(
    {
      app_version: input.appVersion ?? null,
      device_id: input.deviceId ?? null,
      expo_push_token: input.expoPushToken.trim(),
      is_enabled: true,
      last_seen_at: now,
      platform: input.platform ?? null,
      restaurant_id: input.restaurantId,
      updated_at: now,
      user_id: input.userId,
    },
    { onConflict: "restaurant_id,expo_push_token" },
  );
  return { ok: !error };
}

export async function sendRestaurantNewOrderPush(orderId: string) {
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, sent: 0 };
  const order = await getRestaurantAndOrder(supabase, orderId);
  if (!order || order.order_type === "pos") return { ok: true, sent: 0 };
  const { data } = await supabase
    .from("restaurant_pos_push_tokens")
    .select("expo_push_token,user_id,platform")
    .eq("restaurant_id", order.restaurant_id)
    .eq("is_enabled", true)
    .gte("last_seen_at", new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString());
  const rows = (data ?? []) as RestaurantPosPushRow[];
  const userIds = Array.from(
    new Set(rows.map((row) => row.user_id).filter((value): value is string => Boolean(value))),
  );
  const [{ data: memberships }, { data: profiles }] = userIds.length
    ? await Promise.all([
        supabase
          .from("restaurant_memberships")
          .select("user_id")
          .eq("restaurant_id", order.restaurant_id)
          .eq("is_active", true)
          .in("role", ["restaurant_admin", "cashier"])
          .in("user_id", userIds),
        supabase.from("profiles").select("id,global_role").in("id", userIds),
      ])
    : [{ data: [] }, { data: [] }];
  const allowedUsers = new Set([
    ...(memberships ?? []).map((membership) => membership.user_id),
    ...(profiles ?? [])
      .filter((profile) => profile.global_role === "superadmin")
      .map((profile) => profile.id),
  ]);
  const tokens = Array.from(
    new Set(
      rows
        .filter((row) => row.user_id && allowedUsers.has(row.user_id))
        .map((row) => row.expo_push_token)
        .filter(isExpoPushToken),
    ),
  );
  const tokenPlatforms = new Map(rows.map(row => [row.expo_push_token, row.platform]));
  const title = `Pedido nuevo ${order.order_number}`;
  const body = `${order.restaurant?.name ?? "Tu negocio"}: hay un pedido nuevo esperando revision.`;
  const result = await sendExpoMessages(supabase, {
    body,
    eventType: "pos_new_order",
    messages: tokens.map((token) => ({
      body,
      channelId: "pos-orders",
      data: {
        orderId: order.id,
        orderNumber: order.order_number,
        restaurantId: order.restaurant_id,
        type: "pos_new_order",
      },
      priority: "high",
      sound: posNotificationSound(tokenPlatforms.get(token)),
      title,
      to: token,
    })),
    orderId: order.id,
    restaurantId: order.restaurant_id,
    status: order.status,
    title,
  });
  if (result.acceptedTokens?.length) {
    await supabase
      .from("restaurant_pos_push_tokens")
      .update({ last_notified_at: new Date().toISOString() })
      .eq("restaurant_id", order.restaurant_id)
      .in("expo_push_token", result.acceptedTokens);
  }
  return result;
}

async function logPushAttempt(
  supabase: AdminClient,
  input: {
    body: string;
    errorMessage?: string;
    eventType: string;
    orderId?: string;
    restaurantId?: string;
    responsePayload?: Json;
    responseStatus?: string;
    status?: string;
    ticketId?: string;
    title: string;
    token?: string;
  },
) {
  await supabase.from("mobile_push_notification_logs").insert({
    body: input.body,
    error_message: input.errorMessage ?? null,
    event_type: input.eventType,
    expo_push_token: input.token ?? null,
    expo_ticket_id: input.ticketId ?? null,
    order_id: input.orderId ?? null,
    restaurant_id: input.restaurantId ?? null,
    response_payload: input.responsePayload ?? null,
    response_status: input.responseStatus ?? null,
    status: input.status ?? null,
    title: input.title,
  });
}

async function getRestaurantAndOrder(supabase: AdminClient, orderId: string) {
  const { data: order } = await supabase
    .from("orders")
    .select("id,restaurant_id,order_number,order_type,status,tracking_token")
    .eq("bank_checkout_hold", false)
    .eq("bank_schedule_hold", false)
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return null;

  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("id,name,slug")
    .eq("id", order.restaurant_id)
    .maybeSingle();

  return { ...order, restaurant };
}

export async function registerMobilePushToken(input: PushRegistration, supabase = createAdminClient()) {
  if (!supabase || !isExpoPushToken(input.expoPushToken)) {
    return { ok: false };
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("mobile_push_tokens").upsert(
    {
      app_version: input.appVersion ?? null,
      customer_phone: input.customerPhone?.trim() || null,
      device_id: input.deviceId ?? null,
      expo_push_token: input.expoPushToken.trim(),
      is_enabled: true,
      last_seen_at: now,
      platform: input.platform ?? null,
      updated_at: now,
    },
    { onConflict: "expo_push_token" },
  );

  return { ok: !error };
}

/** Sends a restaurant-owned promotion only to customers who previously used
 * the mobile app to order from that restaurant. */
export async function sendRestaurantPromotionPush(input: {
  body: string;
  restaurantId: string;
  restaurantSlug: string;
  title: string;
}) {
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, sent: 0 };

  const { data } = await supabase
    .from("mobile_order_push_tokens")
    .select("expo_push_token,mobile_push_tokens!inner(is_enabled)")
    .eq("restaurant_id", input.restaurantId)
    .eq("mobile_push_tokens.is_enabled", true);
  const tokens = Array.from(new Set((data ?? []).map((row) => row.expo_push_token).filter(isExpoPushToken)));
  const result = await sendExpoMessages(supabase, {
    body: input.body,
    eventType: "restaurant_promotion",
    messages: tokens.map((to) => ({
      body: input.body,
      channelId: "promotions",
      data: { restaurantId: input.restaurantId, restaurantSlug: input.restaurantSlug, type: "restaurant_promotion" },
      priority: "high",
      sound: "default",
      title: input.title,
      to,
    })),
    restaurantId: input.restaurantId,
    title: input.title,
  });
  return { ok: result.ok, sent: result.sent };
}

export async function sendPlatformBroadcastPush(input: { audience: "customers" | "staff" | "riders" | "all"; body: string; title: string }) {
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, sent: 0 };
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const [customers, staff, riders] = await Promise.all([
    input.audience === "staff" || input.audience === "riders" ? Promise.resolve({ data: [] as { expo_push_token: string }[] }) : supabase.from("mobile_push_tokens").select("expo_push_token").eq("is_enabled", true).gte("last_seen_at", since),
    input.audience === "customers" || input.audience === "riders" ? Promise.resolve({ data: [] as { expo_push_token: string }[] }) : supabase.from("restaurant_pos_push_tokens").select("expo_push_token").eq("is_enabled", true).gte("last_seen_at", since),
    input.audience === "customers" || input.audience === "staff" ? Promise.resolve({ data: [] as { expo_push_token: string }[] }) : supabase.from("rider_push_tokens").select("expo_push_token").eq("is_enabled", true).gte("last_seen_at", since),
  ]);
  const tokens = Array.from(new Set([...(customers.data ?? []), ...(staff.data ?? []), ...(riders.data ?? [])].map((row) => row.expo_push_token).filter(isExpoPushToken)));
  let sent = 0;
  let ok = true;
  for (let index = 0; index < tokens.length; index += 100) {
    const result = await sendExpoMessages(supabase, { body: input.body, eventType: "platform_broadcast", messages: tokens.slice(index, index + 100).map((to) => ({ body: input.body, channelId: "platform", data: { audience: input.audience, type: "platform_broadcast" }, priority: "high", sound: "default", title: input.title, to })), title: input.title });
    sent += result.sent;
    ok &&= result.ok;
  }
  return { ok, sent };
}

export async function subscribeOrderToMobilePush(
  input: PushRegistration & {
    orderId: string;
    restaurantId: string;
  },
  supabase = createAdminClient(),
) {
  if (!supabase || !isExpoPushToken(input.expoPushToken)) {
    return { ok: false };
  }

  await registerMobilePushToken(input, supabase);
  const now = new Date().toISOString();
  const { error } = await supabase.from("mobile_order_push_tokens").upsert(
    {
      customer_phone: input.customerPhone?.trim() || null,
      expo_push_token: input.expoPushToken.trim(),
      order_id: input.orderId,
      restaurant_id: input.restaurantId,
      updated_at: now,
    },
    { onConflict: "order_id,expo_push_token" },
  );

  return { ok: !error };
}

export async function sendOrderStatusPush(input: OrderStatusPushInput) {
  const supabase = createAdminClient();
  if (!supabase) {
    return { ok: false, sent: 0 };
  }

  const order = await getRestaurantAndOrder(supabase, input.orderId);
  if (!order) {
    return { ok: false, sent: 0 };
  }

  const { data: rows } = await supabase
    .from("mobile_order_push_tokens")
    .select("order_id,restaurant_id,expo_push_token,customer_phone,mobile_push_tokens!inner(is_enabled)")
    .eq("order_id", input.orderId)
    .eq("mobile_push_tokens.is_enabled", true);

  const tokens = uniqueTokens((rows ?? []) as unknown as OrderPushRow[]);
  if (!tokens.length) {
    return { ok: true, sent: 0 };
  }

  const copy = statusCopy[input.status];
  const title = `${copy.title} ${order.order_number}`;
  const body = `${order.restaurant?.name ?? "Tu restaurante"}: ${copy.body}`;
  const messages = tokens.map((token) => ({
    body,
    channelId: "order-status",
    data: {
      orderId: order.id,
      orderNumber: order.order_number,
      restaurantId: order.restaurant_id,
      restaurantSlug: order.restaurant?.slug ?? "",
      status: input.status,
      trackingToken: order.tracking_token,
      type: "order_status",
    },
    priority: "high",
    sound: "default",
    title,
    to: token,
  }));

  try {
    const response = await fetch(expoPushEndpoint, {
      body: JSON.stringify(messages),
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    const responsePayload = (await response.json().catch(() => null)) as Json;
    const expoResponse = responsePayload as ExpoPushResponse | null;
    const tickets = Array.isArray(expoResponse?.data) ? expoResponse.data : [];
    const requestError = expoResponse?.errors
      ?.map((error) => [error.code, error.message].filter(Boolean).join(": "))
      .filter(Boolean)
      .join(" | ");

    await Promise.all(
      tokens.map((token, index) => {
        const ticket = tickets[index] ?? null;
        return logPushAttempt(supabase, {
          body,
          errorMessage: ticket?.message ?? requestError,
          eventType: input.eventType ?? "order_status",
          orderId: order.id,
          responsePayload,
          responseStatus: ticket?.status ?? `http_${response.status}`,
          restaurantId: order.restaurant_id,
          status: input.status,
          ticketId: ticket?.id,
          title,
          token,
        });
      }),
    );

    const acceptedTokens = tokens.filter((_token, index) => tickets[index]?.status === "ok");
    if (acceptedTokens.length) {
      await supabase
        .from("mobile_order_push_tokens")
        .update({
          last_notified_at: new Date().toISOString(),
          last_notified_status: input.status,
        })
        .eq("order_id", input.orderId)
        .in("expo_push_token", acceptedTokens);
    }

    return { ok: response.ok && acceptedTokens.length === tokens.length, sent: acceptedTokens.length };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "expo-push-failed";
    await Promise.all(
      tokens.map((token) =>
        logPushAttempt(supabase, {
          body,
          errorMessage,
          eventType: input.eventType ?? "order_status",
          orderId: order.id,
          restaurantId: order.restaurant_id,
          status: input.status,
          title,
          token,
        }),
      ),
    );
    return { ok: false, sent: 0 };
  }
}
