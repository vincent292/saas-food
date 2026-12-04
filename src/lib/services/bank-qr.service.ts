import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { authService } from "@/lib/services/auth.service";
import { getActiveSupportSession } from "@/lib/services/support-impersonation.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { bankVaultConfigured, openBankCredentials, sealBankCredentials } from "@/lib/payments/credential-vault";
import { bankCredentialSchema, bankErrorDetails, boliviaDate, BanecoError, createBanecoClient, verifyBankStatus, type BanecoEnvironment } from "@/lib/payments/baneco";
import type { Database, Json } from "@/types/database.types";
import { businessTypeSupportsKitchen } from "@/lib/restaurant-directory-options";
import { sendOrderStatusPush, sendRestaurantNewOrderPush } from "@/lib/services/mobile-push.service";
import { sendOrderWhatsAppNotification } from "@/lib/services/order-whatsapp-notification.service";
import { offerNextRiderForOrder } from "@/lib/services/rider-dispatch.service";

type TestRequest = Database["public"]["Tables"]["bank_qr_test_requests"]["Row"];
type BankConnection = Database["public"]["Tables"]["bank_qr_connections"]["Row"];
export const publicConnectionFields = "id,restaurant_id,environment,label,encryption_mode,branch_code,active,orders_enabled,checked_at,check_result,last_error_code,last_error_stage,last_http_status,last_bank_code,created_at";
export const publicTestFields = "id,connection_id,restaurant_id,environment,transaction_id,amount,currency,due_date,description,status,qr_id,order_id,application_state,application_code,notification_received_at,verified_at,last_attempt_at,next_check_at,consecutive_failures,last_error_code,last_error_stage,last_http_status,last_bank_code,created_at";
const clearDiagnostics = { last_error_code: null, last_error_stage: null, last_http_status: null, last_bank_code: null };

export async function requireBankSuperadmin() {
  const profile = await authService.getCurrentProfile();
  if (!profile || profile.globalRole !== "superadmin" || profile.mustChangePassword || profile.isCustomerAccount) throw new BanecoError("bank-forbidden");
  if (await getActiveSupportSession(profile.id)) throw new BanecoError("bank-support-readonly");
  return profile;
}
function adminClient() {
  const admin = createAdminClient();
  if (!admin) throw new BanecoError("bank-storage-unavailable");
  return admin;
}
function checked<T>(result: { data: T; error: unknown }) {
  if (result.error) throw new BanecoError("bank-storage-unavailable");
  return result.data;
}
export function safeBankError(error: unknown) {
  const known = new Set(["bank-forbidden", "bank-support-readonly", "bank-storage-unavailable", "bank-vault-not-configured", "bank-vault-unreadable", "bank-connection-unverified", "bank-order-ineligible", "bank-invalid-amount", "bank-timeout", "bank-unavailable", "bank-http-error", "bank-invalid-response", "bank-invalid-qr-image", "bank-rejected", "bank-connection-unavailable", "bank-request-unavailable", "bank-operation-busy", "bank-invalid-input"]);
  const code = error instanceof Error ? error.message : "";
  return known.has(code) ? code : "bank-operation-failed";
}

async function connection(admin: ReturnType<typeof adminClient>, id: string, allowDisabled = false) {
  const row = checked(await admin.from("bank_qr_connections").select("*").eq("id", id).maybeSingle());
  if (!row || (!allowDisabled && !row.active)) throw new BanecoError("bank-connection-unavailable");
  const credentials = bankCredentialSchema.safeParse(openBankCredentials(row.credentials_ciphertext, row.id, row.restaurant_id, row.environment));
  if (!credentials.success) throw new BanecoError("bank-vault-unreadable");
  return { row, credentials: credentials.data, bank: createBanecoClient(row.environment, credentials.data) };
}

async function generateReservedQr(admin: ReturnType<typeof adminClient>, request: TestRequest, bank: ReturnType<typeof createBanecoClient>, branchCode: string) {
  let generated: { qrId: string; image: string } | undefined;
  try {
    generated = await bank.generate({ transactionId: request.transaction_id, amount: Number(request.amount), currency: request.currency,
      dueDate: request.due_date, description: request.description, branchCode });
    const saved = checked(await admin.from("bank_qr_test_requests").update({ qr_id: generated.qrId, qr_image: generated.image,
      status: "pending", updated_at: new Date().toISOString() }).eq("id", request.id).eq("status", "generating").select("id").maybeSingle());
    if (!saved) throw new BanecoError("bank-operation-busy", "generation");
  } catch (error) {
    const details = bankErrorDetails(error);
    const beforeGeneration = details.last_error_stage && ["password-encryption", "authentication", "account-encryption"].includes(details.last_error_stage);
    const candidateQrId = generated?.qrId ?? (error instanceof BanecoError && error.stage === "generation" ? error.qrId : null);
    const receivedQrId = candidateQrId && /^[A-Za-z0-9_-]{1,100}$/.test(candidateQrId) ? candidateQrId : null;
    await admin.from("bank_qr_test_requests").update({ ...details, ...(receivedQrId ? { qr_id: receivedQrId } : {}), ...(generated ? { qr_image: generated.image } : {}),
      status: beforeGeneration ? "failed" : "unknown", last_error_code: safeBankError(error), updated_at: new Date().toISOString() })
      .eq("id", request.id).eq("status", "generating");
    throw error;
  }
}

// Capability-based group callers reserve via the private tenant-bound RPC before
// using this adapter. No connection ID or bank credentials come from the browser.
export async function emitReservedGroupQr(requestId: string, groupBillId: string) {
  const admin = adminClient();
  const request = checked(await admin.from("bank_qr_test_requests").select("*").eq("id", requestId).eq("group_bill_id", groupBillId).eq("status", "generating").single());
  if (!request) throw new BanecoError("bank-request-unavailable");
  const { bank, row } = await connection(admin, request.connection_id, true).catch(async error => {
    await admin.from("bank_qr_test_requests").update({ status: "failed", last_error_code: safeBankError(error) }).eq("id", request.id).eq("status", "generating");
    throw error;
  });
  await generateReservedQr(admin, request, bank, row.branch_code);
}
export async function cancelReservedGroupQr(requestId: string, groupBillId: string) {
  const admin = adminClient();
  const request = checked(await admin.from("bank_qr_test_requests").select("id,status").eq("id", requestId).eq("group_bill_id", groupBillId).single());
  if (!request) throw new BanecoError("bank-request-unavailable");
  if (["paid", "cancelled", "failed"].includes(request.status)) return;
  const token = randomUUID();
  const row = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: token, p_id: request.id, p_cancel: true })) as TestRequest | null;
  if (!row) throw new BanecoError("bank-operation-busy");
  await reconcileClaim(admin, row, token, true);
}

// Not exported: callers must pass either the superadmin guard or worker auth.
async function reconcileClaim(admin: ReturnType<typeof adminClient>, current: TestRequest, operationToken: string, cancel = false) {
  try {
    const { bank, row } = await connection(admin, current.connection_id, true);
    let response = await bank.status(current.qr_id!);
    const expected = { qrId: current.qr_id!, amount: Number(current.amount), currency: current.currency,
      branchCode: row.branch_code, dueDate: current.due_date };
    let status = verifyBankStatus(response, expected);
    if (cancel && (status === "pending" || status === "expired")) {
      await bank.cancel(current.qr_id!);
      response = await bank.status(current.qr_id!);
      status = verifyBankStatus(response, expected);
    }
    const payment = Array.isArray(response.payment) ? response.payment[0] : response.payment;
    const transaction = status === "paid" && payment && typeof payment === "object"
      ? String((payment as Record<string, Json>).transactionId) : null;
    const saved = checked(await admin.rpc("finish_baneco_reconciliation", { p_id: current.id, p_token: operationToken,
      p_status: status, p_transaction: transaction, p_error: null, p_details: {} }));
    if (!saved) throw new BanecoError("bank-operation-busy");
  } catch (error) {
    await admin.rpc("finish_baneco_reconciliation", { p_id: current.id, p_token: operationToken,
      p_status: null, p_transaction: null, p_error: safeBankError(error), p_details: bankErrorDetails(error) });
    throw error;
  }
}

type WorkerSignature = { timestamp: string | null; signature: string | null };
export function bankWorkerAuthorized({ timestamp, signature }: WorkerSignature) {
  const secret = process.env.BANK_QR_WORKER_SECRET;
  if (!secret || secret.length < 32 || !timestamp || !/^\d{10}$/.test(timestamp) || !signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  if (Math.abs(Date.now() - Number(timestamp) * 1000) > 60_000) return false;
  const expected = createHmac("sha256", secret).update(`baneco-worker-v1:${timestamp}`).digest();
  return timingSafeEqual(Buffer.from(signature, "hex"), expected);
}

export async function runBankQrWorker(authentication: WorkerSignature) {
  if (!bankWorkerAuthorized(authentication)) throw new BanecoError("bank-forbidden");
  const admin = adminClient();
  const deadline = Date.now() + 35_000;
  let claimed = 0, completed = 0, failed = 0;
  const work = async () => {
    while (claimed < 10 && Date.now() < deadline) {
      // Reserve a local slot before await, then claim exclusively using DB time.
      claimed++;
      const token = randomUUID();
      const row = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: token })) as TestRequest | null;
      if (!row) return;
      try { await reconcileClaim(admin, row, token); completed++; } catch { failed++; }
    }
  };
  await Promise.all([work(), work(), work()]);
  const posted = checked(await admin.rpc("post_waiting_baneco_payments", {}));
  await activatePaidBankOrders(admin);
  const released = checked(await admin.rpc("release_baneco_group_ready", {})) as { orderId: string; isDelivery: boolean }[];
  await Promise.allSettled((released ?? []).flatMap(order => [sendOrderStatusPush({ orderId: order.orderId, status: "ready" }),
    ...(order.isDelivery ? [offerNextRiderForOrder(order.orderId)] : [])]));
  return { completed, failed, posted };
}

async function activatePaidBankOrders(admin: ReturnType<typeof adminClient>, requestId?: string) {
  for (let attempt = 0; attempt < (requestId ? 1 : 10); attempt++) {
    const token = randomUUID();
    const job = checked(requestId ? await admin.rpc("claim_baneco_order_activation_for_request", { p_request_id: requestId, p_token: token }) : await admin.rpc("claim_baneco_order_activation", { p_token: token })) as { requestId: string; restaurantId: string } | null;
    if (!job) return;
    try {
      const [restaurant, settings] = await Promise.all([
        admin.from("restaurants").select("business_type").eq("id", job.restaurantId).single(),
        admin.from("restaurant_settings").select("kitchen_enabled").eq("restaurant_id", job.restaurantId).single(),
      ]);
      const restaurantRow = checked(restaurant), settingsRow = checked(settings);
      if (!restaurantRow || !settingsRow) throw new BanecoError("bank-storage-unavailable");
      const usesKitchen = businessTypeSupportsKitchen(restaurantRow.business_type) && settingsRow.kitchen_enabled !== false;
      const result = checked(await admin.rpc("activate_baneco_paid_order", { p_request_id: job.requestId, p_token: token, p_uses_kitchen: usesKitchen })) as
        { orderId: string; status: "pending" | "accepted" | "preparing" | "ready"; isDelivery: boolean; notify: boolean; deferred: boolean } | null;
      if (result) {
        if (result.notify && result.status !== "pending") await Promise.allSettled([
          sendRestaurantNewOrderPush(result.orderId),
          sendOrderStatusPush({ orderId: result.orderId, status: result.status }),
          sendOrderWhatsAppNotification({ event: result.status === "ready" ? "ready" : "accepted", orderId: result.orderId }),
        ]);
        if (result.status === "ready" && result.isDelivery) {
          const dispatch = await offerNextRiderForOrder(result.orderId);
          if (!dispatch.ok) throw new BanecoError("bank-operation-failed");
        }
        if (result.deferred) continue;
      }
      checked(await admin.rpc("finish_baneco_order_activation", { p_request_id: job.requestId, p_token: token, p_success: true }));
    } catch {
      await admin.rpc("finish_baneco_order_activation", { p_request_id: job.requestId, p_token: token, p_success: false });
    }
  }
}

// This endpoint receives an unauthenticated hint because Baneco's manual has no
// signature contract. Only locally known IDs can trigger authenticated queries.
export async function acceptBanecoPaymentNotice(qrId: string) {
  const admin = adminClient();
  const id = checked(await admin.rpc("queue_baneco_payment_notification", { p_qr_id: qrId }));
  if (!id) return null;
  return async () => {
    try {
      for (let attempt = 0; attempt < 18; attempt++) {
        const operationToken = randomUUID();
        const row = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: operationToken, p_id: id })) as TestRequest | null;
        if (row) { await reconcileClaim(admin, row, operationToken); await activatePaidBankOrders(admin, id); return; }
        const current = checked(await admin.from("bank_qr_test_requests").select("operation_until,status,last_attempt_at,notification_received_at").eq("id", id).maybeSingle());
        if (!current?.operation_until || ["paid", "cancelled"].includes(current.status) ||
          (current.last_attempt_at && current.notification_received_at && current.last_attempt_at >= current.notification_received_at)) return;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } catch { /* Persistent reservation/backoff and cron recover interrupted work. */ }
  };
}

async function publicOrder(admin: ReturnType<typeof adminClient>, orderId: string, token: string) {
  const order = checked(await admin.from("orders").select("id,restaurant_id,order_type,total,payment_status,payment_method,status,bank_checkout_hold,bank_schedule_hold,requested_fulfillment_at,group_order_session_id,payment_receipt_url,payment_receipt_reference")
    .eq("id", orderId).eq("tracking_token", token).maybeSingle());
  if (!order) throw new BanecoError("bank-request-unavailable");
  return order;
}

export const bankOrderPaymentService = {
  async verify(orderId: string, token: string) {
    const admin = adminClient();
    await publicOrder(admin, orderId, token);
    const request = checked(await admin.from("bank_qr_test_requests").select("id,status").eq("order_id", orderId)
      .not("status", "in", "(failed,cancelled)").order("created_at", { ascending: false }).limit(1).maybeSingle());
    if (!request) return this.get(orderId, token);
    let verificationPending = false;
    if (request.status !== "paid") {
      const operationToken = randomUUID();
      // Share the worker's lease and backoff. Repeated taps cannot flood the bank
      // or bypass a verification already running; this operation never cancels.
      const claim = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: operationToken, p_id: request.id })) as TestRequest | null;
      if (claim) await reconcileClaim(admin, claim, operationToken);
      else verificationPending = true;
    }
    return { ...await this.get(orderId, token), verificationPending };
  },
  async activateVerifiedCheckout(orderId: string, token: string) {
    const payment = await this.get(orderId, token);
    if (payment.status === "paid" && "applicationState" in payment && payment.applicationState === "applied"
      && !payment.scheduleHeld && (payment.checkoutHeld || payment.orderStatus === "pending")) {
      await activatePaidBankOrders(adminClient(), "requestId" in payment ? payment.requestId : undefined);
    }
  },
  async availableForRestaurant(restaurantId: string, currency = "BOB") {
    if (currency !== "BOB" || !bankVaultConfigured()) return false;
    try {
      const account = checked(await adminClient().rpc("resolve_baneco_collection", { p_restaurant: restaurantId }));
      return Boolean(account);
    } catch { return false; }
  },
  async get(orderId: string, token: string) {
    const admin = adminClient();
    const order = await publicOrder(admin, orderId, token);
    const lifecycle = { checkoutHeld: order.bank_checkout_hold, scheduleHeld: order.bank_schedule_hold, scheduledFor: order.requested_fulfillment_at, paymentStatus: order.payment_status, orderStatus: order.status };
    const request = checked(await admin.from("bank_qr_test_requests").select("id,status,qr_image,amount,application_state,due_date,collection_route")
      .eq("order_id", order.id).not("status", "in", "(failed,cancelled)").order("created_at", { ascending: false }).limit(1).maybeSingle());
    if (request) {
      const compatible = order.status !== "cancelled" && !["cancelled", "refunded"].includes(order.payment_status)
        && Number(order.total) === Number(request.amount) && (order.payment_status !== "paid" || request.status === "paid");
      return { ...lifecycle, available: true, requestId: request.id, collectionRoute: request.collection_route, status: compatible || request.status === "paid" ? request.status : "review", amount: Number(request.amount), applicationState: compatible ? request.application_state : "review",
        image: compatible && request.status === "pending" && request.due_date >= boliviaDate() ? request.qr_image : null };
    }
    if (order.payment_status === "paid") return { ...lifecycle, available: false, status: "paid" };
    const eligible = order.payment_status === "pending" && order.payment_method === "qr" && order.status !== "cancelled" && (order.status !== "delivered" || order.order_type === "table")
      && !order.group_order_session_id && !order.payment_receipt_url && !order.payment_receipt_reference && Number(order.total) >= .01 && Number(order.total) <= 50000;
    if (!eligible) return { ...lifecycle, available: false, status: "unavailable" };
    const [account, child] = await Promise.all([
      admin.rpc("resolve_baneco_collection", { p_restaurant: order.restaurant_id }),
      admin.from("multisite_order_children").select("id,multisite_order_id").eq("order_id", order.id).limit(1).maybeSingle(),
    ]);
    const childOrder = checked(child);
    const multiBank = childOrder ? checked(await admin.from("multisite_orders").select("bank_payments").eq("id", childOrder.multisite_order_id).single())?.bank_payments : false;
    return { ...lifecycle, available: Boolean(checked(account)) && (!childOrder || Boolean(multiBank)), status: "not_created", amount: Number(order.total) };
  },
  async generate(orderId: string, token: string) {
    const admin = adminClient();
    await publicOrder(admin, orderId, token);
    const result = await admin.rpc("reserve_baneco_order_qr", { p_order_id: orderId, p_tracking_token: token });
    if (result.error?.message === "bank-order-ineligible") throw new BanecoError("bank-order-ineligible");
    const reservation = checked(result) as { claimed: boolean; request: TestRequest } | null;
    if (!reservation?.request) throw new BanecoError("bank-storage-unavailable");
    if (reservation.claimed) {
      const resolved = await connection(admin, reservation.request.connection_id, true).catch(async error => {
        await admin.from("bank_qr_test_requests").update({ status: "failed", last_error_code: safeBankError(error) })
          .eq("id", reservation.request.id).eq("status", "generating");
        throw error;
      });
      const { bank, row } = resolved;
      await generateReservedQr(admin, reservation.request, bank, row.branch_code);
    }
    return this.get(orderId, token);
  },
  async cancel(orderId: string, token: string) {
    const admin = adminClient();
    await publicOrder(admin, orderId, token);
    const request = checked(await admin.from("bank_qr_test_requests").select("id,status").eq("order_id", orderId)
      .not("status", "in", "(failed,cancelled)").order("created_at", { ascending: false }).limit(1).maybeSingle());
    if (!request || request.status === "paid") return this.get(orderId, token);
    const operationToken = randomUUID();
    const row = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: operationToken, p_id: request.id, p_cancel: true })) as TestRequest | null;
    if (!row) throw new BanecoError("bank-operation-busy");
    await reconcileClaim(admin, row, operationToken, true);
    return this.get(orderId, token);
  },
  async abandonCheckout(orderId: string, token: string) {
    const admin = adminClient();
    const order = await publicOrder(admin, orderId, token);
    if (order.bank_checkout_hold && order.status === "cancelled" && order.payment_status === "cancelled") {
      const payment = await this.get(orderId, token);
      if (["not_created", "unavailable"].includes(payment.status)) return { abandoned: true };
      throw new BanecoError("bank-operation-busy");
    }
    if (!order.bank_checkout_hold || order.payment_status !== "pending") throw new BanecoError("bank-order-ineligible");
    const payment = await this.cancel(orderId, token);
    if (!["not_created", "unavailable"].includes(payment.status)) throw new BanecoError("bank-operation-busy");
    const abandoned = checked(await admin.rpc("abandon_baneco_checkout", { p_order: orderId, p_token: token }));
    if (!abandoned) throw new BanecoError("bank-operation-busy");
    return { abandoned: true };
  },
};

// Public methods enforce server-side role checks too, not just page visibility.
export const bankQrService = {
  async list(imageRequestId?: string) {
    await requireBankSuperadmin();
    const admin = adminClient();
    const [connections, requests] = await Promise.all([
      admin.from("bank_qr_connections").select(publicConnectionFields).order("created_at", { ascending: false }).limit(100),
      admin.from("bank_qr_test_requests").select(publicTestFields).order("created_at", { ascending: false }).limit(30),
    ]);
    const rows = checked(requests) ?? [];
    const selectedId = rows.find(row => row.id === imageRequestId)?.id ?? rows[0]?.id;
    // Fetch only one QR image, not up to 30 multi-megabyte blobs per render.
    const selected = selectedId ? checked(await admin.from("bank_qr_test_requests").select("id,qr_image").eq("id", selectedId).maybeSingle()) : null;
    return { connections: checked(connections) ?? [], requests: rows.map(row => ({ ...row, qr_image: selected?.id === row.id ? selected.qr_image : null })) };
  },
  async save(input: { restaurantId: string; label: string; environment: BanecoEnvironment; branchCode: string; credentials: unknown }) {
    const profile = await requireBankSuperadmin();
    const admin = adminClient();
    const restaurant = checked(await admin.from("restaurants").select("id").eq("id", input.restaurantId).is("deleted_at", null).maybeSingle());
    if (!restaurant) throw new BanecoError("bank-connection-unavailable");
    const credentials = bankCredentialSchema.parse(input.credentials);
    const id = randomUUID();
    const ciphertext = sealBankCredentials(credentials, id, restaurant.id, input.environment);
    const result = await admin.from("bank_qr_connections").insert({ id, restaurant_id: restaurant.id,
      environment: input.environment, label: input.label, branch_code: input.branchCode,
      encryption_mode: credentials.encryptionMode, credentials_ciphertext: ciphertext, created_by: profile.id });
    if (result.error?.code === "23505") throw new BanecoError("bank-connection-unavailable");
    checked(result);
    return id;
  },
  async disable(id: string) {
    await requireBankSuperadmin();
    checked(await adminClient().from("bank_qr_connections").update({ active: false }).eq("id", id));
    // Existing QR records retain this immutable credential version for reconciliation.
  },
  async retryApplication(requestId: string) {
    await requireBankSuperadmin();
    checked(await adminClient().rpc("retry_baneco_order_payment", { p_request_id: requestId }));
  },
  async setOrdersEnabled(id: string, enabled: boolean) {
    await requireBankSuperadmin();
    const admin = adminClient();
    const { row } = await connection(admin, id);
    if (row.environment !== "production" || row.check_result !== "ok") throw new BanecoError("bank-connection-unverified");
    checked(await admin.from("bank_qr_connections").update({ orders_enabled: enabled }).eq("id", id));
  },
  async useProduction(id: string) {
    const profile = await requireBankSuperadmin();
    const admin = adminClient();
    const { row, credentials } = await connection(admin, id);
    if (row.environment !== "certification") throw new BanecoError("bank-invalid-input");
    const existing = checked(await admin.from("bank_qr_connections").select("id").eq("restaurant_id", row.restaurant_id)
      .eq("environment", "production").eq("active", true).maybeSingle());
    if (existing) throw new BanecoError("bank-connection-unavailable");
    // Authenticate the intended environment before creating a new immutable version.
    // Never modify the source: historical certification attempts retain their AAD.
    await createBanecoClient("production", credentials).checkConnection();
    const newId = randomUUID();
    checked(await admin.from("bank_qr_connections").insert({ id: newId, restaurant_id: row.restaurant_id,
      environment: "production", label: `${row.label.slice(0, 80)} · producción`, branch_code: row.branch_code,
      encryption_mode: row.encryption_mode, credentials_ciphertext: sealBankCredentials(credentials, newId, row.restaurant_id, "production"),
      created_by: profile.id, checked_at: new Date().toISOString(), check_result: "ok" }));
    return newId;
  },
  async check(id: string) {
    await requireBankSuperadmin();
    const admin = adminClient();
    const { bank } = await connection(admin, id);
    try {
      await bank.checkConnection();
      checked(await admin.from("bank_qr_connections").update({ ...clearDiagnostics, checked_at: new Date().toISOString(), check_result: "ok" }).eq("id", id));
    } catch (error) {
      await admin.from("bank_qr_connections").update({ ...bankErrorDetails(error), last_error_code: safeBankError(error), checked_at: new Date().toISOString(), check_result: "error" }).eq("id", id);
      throw error;
    }
  },
  async generate(input: { requestId: string; connectionId: string; amount: number; currency: "BOB" | "USD"; dueDate: string; description: string }) {
    const profile = await requireBankSuperadmin();
    const admin = adminClient();
    // Resolve/decrypt before reserving so missing vault configuration creates no attempt.
    const { row, bank } = await connection(admin, input.connectionId);
    const reserved = await admin.rpc("reserve_baneco_test_qr", { p_id: input.requestId,
      p_connection_id: input.connectionId, p_actor_id: profile.id, p_amount: input.amount,
      p_currency: input.currency, p_due_date: input.dueDate, p_description: input.description });
    if (reserved.error?.message === "bank-connection-unverified") throw new BanecoError("bank-connection-unverified");
    const result = checked(reserved);
    const reservation = result as { claimed: boolean; request: TestRequest } | null;
    if (!reservation?.request) throw new BanecoError("bank-storage-unavailable");
    if (!reservation.claimed) return { id: reservation.request.id, created: false };
    await generateReservedQr(admin, reservation.request, bank, row.branch_code);
    return { id: input.requestId, created: true };
  },
  async reconcile(requestId: string, cancel = false) {
    await requireBankSuperadmin();
    const admin = adminClient();
    const current = checked(await admin.from("bank_qr_test_requests").select("id,qr_id,status").eq("id", requestId).maybeSingle());
    if (!current?.qr_id) throw new BanecoError("bank-request-unavailable");
    if (current.status === "paid" || current.status === "cancelled") return;
    const operationToken = randomUUID();
    const locked = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: operationToken, p_id: requestId, p_cancel: cancel })) as TestRequest | null;
    if (!locked) throw new BanecoError("bank-operation-busy");
    await reconcileClaim(admin, locked, operationToken, cancel);
  },
};

export async function requireBankOwner(restaurantId: string) {
  const profile = await authService.getCurrentProfile();
  if (!profile || profile.mustChangePassword || profile.isCustomerAccount || await getActiveSupportSession(profile.id)) throw new BanecoError("bank-forbidden");
  const admin = adminClient();
  const restaurant = checked(await admin.from("restaurants").select("id,owner_user_id,status,deleted_at").eq("id", restaurantId).maybeSingle());
  if (!restaurant || restaurant.deleted_at || (profile.globalRole !== "superadmin" && (restaurant.owner_user_id !== profile.id || restaurant.status !== "active"))) throw new BanecoError("bank-forbidden");
  return { admin, profile };
}
export const bankBranchConnectionService = {
  async list(restaurantId: string) {
    const { admin } = await requireBankOwner(restaurantId);
    return checked(await admin.from("bank_qr_connections").select(publicConnectionFields).eq("restaurant_id", restaurantId)
      .eq("environment", "production").order("created_at", { ascending: false }).limit(20)) ?? [];
  },
  async save(restaurantId: string, input: { label: string; branchCode: string; credentials: unknown }) {
    const { admin, profile } = await requireBankOwner(restaurantId);
    const credentials = bankCredentialSchema.parse(input.credentials);
    const id = randomUUID();
    const result = await admin.from("bank_qr_connections").insert({ id, restaurant_id: restaurantId, environment: "production",
      label: input.label, branch_code: input.branchCode, encryption_mode: credentials.encryptionMode,
      credentials_ciphertext: sealBankCredentials(credentials, id, restaurantId, "production"), created_by: profile.id });
    if (result.error?.code === "23505") throw new BanecoError("bank-connection-unavailable");
    checked(result);
  },
  async operate(restaurantId: string, id: string, operation: "check" | "enable" | "disable") {
    const { admin } = await requireBankOwner(restaurantId);
    // Check the tenant BEFORE opening the credentials or calling Baneco.
    const metadata = checked(await admin.from("bank_qr_connections").select("id,environment").eq("restaurant_id", restaurantId).eq("id", id).eq("active", true).maybeSingle());
    if (!metadata || metadata.environment !== "production") throw new BanecoError("bank-connection-unavailable");
    if (operation === "disable") {
      checked(await admin.from("bank_qr_connections").update({ active: false, orders_enabled: false }).eq("id", id).eq("restaurant_id", restaurantId));
      return;
    }
    const { bank, row } = await connection(admin, id);
    if (operation === "check") {
      try {
        await bank.checkConnection();
        checked(await admin.from("bank_qr_connections").update({ ...clearDiagnostics, checked_at: new Date().toISOString(), check_result: "ok" }).eq("id", id));
      } catch (error) {
        await admin.from("bank_qr_connections").update({ ...bankErrorDetails(error), last_error_code: safeBankError(error), checked_at: new Date().toISOString(), check_result: "error" }).eq("id", id);
        throw error;
      }
    } else {
      if (row.check_result !== "ok") throw new BanecoError("bank-connection-unverified");
      const settings = checked(await admin.from("restaurant_settings").select("currency").eq("restaurant_id", restaurantId).single());
      if (!settings || settings.currency !== "BOB") throw new BanecoError("bank-order-ineligible");
      checked(await admin.from("bank_qr_connections").update({ orders_enabled: true }).eq("id", id).eq("restaurant_id", restaurantId));
    }
  },
};

// These fields/types never include a password, bank key, account or bearer token.
export type PublicBankConnection = Omit<BankConnection, "credentials_ciphertext" | "created_by">;

const reactivationAmount = 550;
const reactivationCurrency = "BOB";
const reactivationDescription = "Reactivación plataforma Dra. Estefany Ballesteros";
const reactivationIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

type ReactivationStatus = "active" | "available" | "generating" | "pending" | "expired" | "review";

export async function clinicReactivationPayment(generate: boolean, showQr: boolean): Promise<{ status: ReactivationStatus; qrImage?: string }> {
  const id = process.env.TEFF_REACTIVATION_REQUEST_ID;
  const connectionId = process.env.TEFF_REACTIVATION_CONNECTION_ID;
  if (!id || !connectionId || !reactivationIdPattern.test(id) || !reactivationIdPattern.test(connectionId)) {
    throw new BanecoError("bank-connection-unavailable");
  }

  const admin = adminClient();
  const transactionId = `TEFF-${id.replaceAll("-", "")}`;
  const readRequest = async () => checked(await admin.from("bank_qr_test_requests")
    .select("id,status,connection_id,transaction_id,order_id,group_bill_id,amount,currency,environment,qr_id,bank_transaction_id,verified_at,due_date,updated_at")
    .eq("id", id).maybeSingle());

  let current = await readRequest();
  if (current && (current.connection_id !== connectionId || current.transaction_id !== transactionId ||
    current.order_id || current.group_bill_id || current.environment !== "production" ||
    Number(current.amount) !== reactivationAmount || current.currency !== reactivationCurrency)) {
    throw new BanecoError("bank-request-unavailable");
  }

  if (generate && (!current || current.status === "failed")) {
    const { row, bank } = await connection(admin, connectionId);
    if (row.environment !== "production" || row.check_result !== "ok" || !row.orders_enabled) {
      throw new BanecoError("bank-connection-unverified");
    }
    const deadline = new Date(`${boliviaDate()}T12:00:00Z`);
    deadline.setUTCDate(deadline.getUTCDate() + 30);
    const dueDate = deadline.toISOString().slice(0, 10);
    const reserved = current
      ? await admin.from("bank_qr_test_requests").update({
        status: "generating", last_error_code: null, updated_at: new Date().toISOString(), due_date: dueDate,
      }).eq("id", id).eq("status", "failed").is("qr_id", null).select().maybeSingle()
      : await admin.from("bank_qr_test_requests").upsert({
        id, connection_id: connectionId, restaurant_id: row.restaurant_id, receiver_restaurant_id: row.restaurant_id,
        environment: "production", transaction_id: transactionId, amount: reactivationAmount, currency: reactivationCurrency,
        due_date: dueDate, description: reactivationDescription, created_by: row.created_by,
      }, { onConflict: "id", ignoreDuplicates: true }).select().maybeSingle();
    const reservation = checked(reserved);
    if (reservation) await generateReservedQr(admin, reservation, bank, row.branch_code);
    current = await readRequest();
  }

  if (current?.qr_id && ["pending", "unknown", "review", "expired"].includes(current.status)) {
    const operationToken = randomUUID();
    const claim = checked(await admin.rpc("claim_baneco_reconciliation", { p_token: operationToken, p_id: id })) as TestRequest | null;
    if (claim) {
      try { await reconcileClaim(admin, claim, operationToken); } catch { /* Existing bank backoff retries safely. */ }
      current = await readRequest();
    }
  }

  if (!current || current.status === "failed") return { status: "available" };
  if (current.status === "paid" && current.qr_id && current.verified_at && current.bank_transaction_id) return { status: "active" };
  if (current.status === "generating" && Date.now() - Date.parse(current.updated_at) < 90_000) return { status: "generating" };
  if (current.status === "cancelled" || current.status === "expired" ||
    (current.status === "pending" && current.due_date < boliviaDate())) return { status: "expired" };
  if (current.status === "pending" && current.qr_id) {
    if (!showQr) return { status: "pending" };
    const image = checked(await admin.from("bank_qr_test_requests").select("qr_image")
      .eq("id", id).eq("status", "pending").maybeSingle());
    return { status: "pending", qrImage: image?.qr_image ?? undefined };
  }
  return { status: "review" };
}
