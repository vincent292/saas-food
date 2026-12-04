import "server-only";

import { authService } from "@/lib/services/auth.service";
import { membershipService } from "@/lib/services/membership.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatLocalDateTimeInput, localDateTimeInputToIso } from "@/lib/utils/business-hours";
import type { Database } from "@/types/database.types";

type PaymentMethod = Database["public"]["Enums"]["payment_method_type"];
type Order = Pick<Database["public"]["Tables"]["orders"]["Row"], "id" | "order_number" | "order_origin" | "order_type" | "payment_method" | "payment_status" | "status" | "total" | "created_at" | "cancelled_at" | "bank_checkout_hold" | "group_cash_due">;
type ReportEntry = {
  id: string;
  number: string;
  time: string;
  channel: string;
  method: PaymentMethod;
  kind: "Cobro" | "Reembolso" | "Pendiente" | "Anulado";
  amount: number;
  currency: string;
  orderId: string | null;
};

const orderColumns = "id,order_number,order_origin,order_type,payment_method,payment_status,status,total,created_at,cancelled_at,bank_checkout_hold,group_cash_due";
const timeFormatter = new Intl.DateTimeFormat("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/La_Paz" });
const amountInCents = (amount: number) => Math.round(Number(amount) * 100);
const channelNames: Record<Order["order_origin"], string> = {
  pos_counter: "Mostrador",
  table_qr: "Mesa",
  web_checkout: "Web / app",
  phone_whatsapp: "WhatsApp / teléfono",
  external_platform: "Plataforma externa",
};
export const reportPaymentLabels: Record<PaymentMethod, string> = {
  qr: "QR", cash: "Efectivo", bank_transfer: "Transferencia", card: "Tarjeta", other: "Otro",
};

export function reportDay(value?: string) {
  const today = formatLocalDateTimeInput().slice(0, 10);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "2000-01-01" || value > today) return today;
  const candidate = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(candidate.getTime()) && candidate.toISOString().slice(0, 10) === value ? value : today;
}

export async function getDailyReportBranch(restaurantId: string) {
  const profile = await authService.getCurrentProfile();
  if (!profile || profile.mustChangePassword || profile.isCustomerAccount) return null;
  const memberships = await membershipService.listActiveRestaurantsForUser(profile.id);
  return memberships.find(entry => entry.restaurant.id === restaurantId && (entry.role === "restaurant_admin" || entry.role === "cashier"))?.restaurant ?? null;
}

async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let start = 0;; start += 500) {
    const { data, error } = await page(start, start + 499);
    if (error || !data) throw new Error("No se pudo cargar el reporte diario.");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

function orderChannel(order?: Order) {
  if (!order) return "Grupal";
  return order.order_type === "table" ? "Mesa" : channelNames[order.order_origin] ?? "Pedido";
}

export async function getDailySalesReport(restaurantId: string, requestedDate?: string) {
  const branch = await getDailyReportBranch(restaurantId);
  if (!branch) return null;
  const admin = createAdminClient();
  if (!admin) throw new Error("El servicio de reportes no está disponible.");

  const date = reportDay(requestedDate);
  const start = localDateTimeInputToIso(`${date}T00:00`)!;
  const tomorrow = new Date(new Date(`${date}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
  const end = localDateTimeInputToIso(`${tomorrow}T00:00`)!;

  const [ledger, bank, dailyOrders, cancelledOrders, cancellations, settings] = await Promise.all([
    allRows((from, to) => admin.from("cash_movements").select("id,order_id,type,payment_method,amount,created_at")
      .eq("restaurant_id", branch.id).in("type", ["sale", "expense"]).not("order_id", "is", null)
      .is("bank_qr_request_id", null).gte("created_at", start).lt("created_at", end).order("id").range(from, to)),
    allRows((from, to) => admin.from("bank_qr_test_requests").select("id,order_id,group_bill_id,amount,currency,verified_at")
      .eq("restaurant_id", branch.id).eq("environment", "production").eq("status", "paid")
      .or("order_id.not.is.null,group_bill_id.not.is.null")
      .gte("verified_at", start).lt("verified_at", end).order("id").range(from, to)),
    allRows((from, to) => admin.from("orders").select(orderColumns).eq("restaurant_id", branch.id)
      .gte("created_at", start).lt("created_at", end).order("id").range(from, to)),
    allRows((from, to) => admin.from("orders").select(orderColumns).eq("restaurant_id", branch.id)
      .gte("cancelled_at", start).lt("cancelled_at", end).order("id").range(from, to)),
    allRows((from, to) => admin.from("order_cancellation_reviews").select("id,order_id,order_number,order_type,payment_method,total,cancelled_at")
      .eq("restaurant_id", branch.id).gte("cancelled_at", start).lt("cancelled_at", end).order("id").range(from, to)),
    admin.from("restaurant_settings").select("currency").eq("restaurant_id", branch.id).maybeSingle(),
  ]);
  if (settings.error) throw new Error("No se pudo cargar la moneda de la sucursal.");
  const currency = settings.data?.currency || "BOB";

  const groupBillIds = bank.flatMap(row => row.group_bill_id ? [row.group_bill_id] : []);
  const groupOrderIds = new Map<string, string>();
  for (let i = 0; i < groupBillIds.length; i += 100) {
    const { data, error } = await admin.from("bank_group_bills").select("id,order_id").eq("restaurant_id", branch.id).in("id", groupBillIds.slice(i, i + 100));
    if (error) throw new Error("No se pudieron consultar los cobros grupales.");
    for (const row of data ?? []) if (row.order_id) groupOrderIds.set(row.id, row.order_id);
  }

  const orders = new Map([...dailyOrders, ...cancelledOrders].map(row => [row.id, row]));
  const relevantOrderIds = new Set([
    ...ledger.map(row => row.order_id), ...bank.map(row => row.order_id), ...groupOrderIds.values(), ...cancellations.map(row => row.order_id),
  ]);
  const extraIds = [...relevantOrderIds].filter((id): id is string => Boolean(id && !orders.has(id)));
  for (let i = 0; i < extraIds.length; i += 100) {
    const { data, error } = await admin.from("orders").select(orderColumns).eq("restaurant_id", branch.id).in("id", extraIds.slice(i, i + 100));
    if (error) throw new Error("No se pudo cargar el detalle de pedidos.");
    for (const row of data ?? []) orders.set(row.id, row);
  }

  const entries: ReportEntry[] = [];
  const append = (entry: Omit<ReportEntry, "number" | "channel">, fallback?: { number: string; channel?: string }) => {
    const order = entry.orderId ? orders.get(entry.orderId) : undefined;
    entries.push({ ...entry, number: order?.order_number ?? fallback?.number ?? "Sin número",
      channel: order ? orderChannel(order) : fallback?.channel ?? "Pedido" });
  };
  for (const row of ledger) {
    append({ id: row.id, orderId: row.order_id, time: row.created_at, method: row.payment_method,
      amount: Number(row.amount), currency, kind: row.type === "sale" ? "Cobro" : "Reembolso" });
  }
  for (const row of bank) {
    if (!row.verified_at) continue;
    const orderId = row.order_id ?? (row.group_bill_id ? groupOrderIds.get(row.group_bill_id) ?? null : null);
    append({ id: row.id, orderId, time: row.verified_at, method: "qr", amount: Number(row.amount), currency: row.currency, kind: "Cobro" },
      { number: row.group_bill_id ? "Grupo sin número" : "Sin número", channel: row.group_bill_id ? "Grupal" : "Pedido" });
  }
  const annulled = new Set<string>();
  for (const row of cancellations) {
    if (annulled.has(row.order_id)) continue;
    annulled.add(row.order_id);
    append({ id: row.id, orderId: row.order_id, time: row.cancelled_at, method: row.payment_method ?? "other",
      amount: Number(row.total), currency, kind: "Anulado" }, { number: row.order_number });
  }
  for (const order of cancelledOrders) {
    if (order.cancelled_at && !annulled.has(order.id)) {
      append({ id: order.id, orderId: order.id, time: order.cancelled_at, method: order.payment_method, amount: Number(order.total), currency, kind: "Anulado" });
    }
  }
  for (const order of dailyOrders) {
    if (!order.bank_checkout_hold && order.status !== "cancelled" && order.payment_status === "pending") {
      append({ id: order.id, orderId: order.id, time: order.created_at, method: order.payment_method,
        amount: Number(order.group_cash_due || order.total), currency, kind: "Pendiente" });
    }
  }
  entries.sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || a.id.localeCompare(b.id));

  const totals = [...new Set([currency, ...entries.map(entry => entry.currency)])].map(code => {
    const inCurrency = entries.filter(entry => entry.currency === code);
    const payments = inCurrency.filter(entry => entry.kind === "Cobro");
    const byMethod = (method: PaymentMethod) => payments.filter(entry => entry.method === method).reduce((sum, entry) => sum + amountInCents(entry.amount), 0);
    const gross = payments.reduce((sum, entry) => sum + amountInCents(entry.amount), 0);
    const refunds = inCurrency.filter(entry => entry.kind === "Reembolso").reduce((sum, entry) => sum + amountInCents(entry.amount), 0);
    const qr = byMethod("qr");
    const cash = byMethod("cash");
    return { currency: code, gross: gross / 100, qr: qr / 100, cash: cash / 100, other: (gross - qr - cash) / 100, refunds: refunds / 100, net: (gross - refunds) / 100 };
  });

  return {
    branch, date, totals,
    paidOrders: new Set(entries.filter(entry => entry.kind === "Cobro" && entry.orderId).map(entry => entry.orderId)).size,
    pending: entries.filter(entry => entry.kind === "Pendiente").length,
    cancelled: entries.filter(entry => entry.kind === "Anulado").length,
    entries: entries.map(entry => ({ ...entry, time: timeFormatter.format(new Date(entry.time)) })),
  };
}

export type DailySalesReport = NonNullable<Awaited<ReturnType<typeof getDailySalesReport>>>;
