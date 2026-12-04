import "server-only";

import { getSiteUrl } from "@/lib/seo/site-url";
import { createAdminClient } from "@/lib/supabase/admin";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type StorageKind = "private" | "whatsapp-receipts";

export function privateFilePath(key: string[] | undefined) {
  if (!key?.length || key.length > 9 || key.some(part => !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,199}$/.test(part))) return null;
  return key.join("/");
}

async function restaurantRoles(admin: Admin, restaurantId: string, userId: string) {
  const [restaurant, memberships] = await Promise.all([
    admin.from("restaurants").select("owner_user_id,status,deleted_at").eq("id", restaurantId).maybeSingle(),
    admin.from("restaurant_memberships").select("role").eq("restaurant_id", restaurantId).eq("user_id", userId).eq("is_active", true),
  ]);
  const row = restaurant.data;
  const owner = !restaurant.error && !row?.deleted_at && row?.owner_user_id === userId;
  const roles = !restaurant.error && !memberships.error && row?.status === "active" && !row.deleted_at
    ? memberships.data?.map(member => member.role) ?? [] : [];
  return { owner, manager: owner || roles.includes("restaurant_admin"), cashier: roles.includes("cashier") };
}

export async function canReadPrivateFile(admin: Admin, userId: string, path: string, kind: StorageKind) {
  if (!privateFilePath(path.split("/"))) return false;
  const [scope, id, folder, recordId] = path.split("/");
  const url = `/api/storage/${kind}/${path}`;
  const urls = [url, `${getSiteUrl()}${url}`, `https://yopido.shop${url}`, `https://www.yopido.shop${url}`];
  const { data: profile, error: profileError } = await admin.from("profiles").select("global_role").eq("id", userId).maybeSingle();
  if (profileError) return false;
  const globalAdmin = profile?.global_role === "superadmin";

  if (scope === "restaurants" && id) {
    const roles = await restaurantRoles(admin, id, userId);
    if (kind === "whatsapp-receipts" || folder === "payment-receipts") {
      if (!globalAdmin && !roles.manager && !roles.cashier) return false;
      const { data } = await admin.from("orders").select("id").eq("restaurant_id", id).in("payment_receipt_url", urls).limit(1).maybeSingle();
      if (data) return true;
      if (kind !== "whatsapp-receipts") return false;
      const { data: cart } = await admin.from("whatsapp_order_drafts").select("id").eq("restaurant_id", id).in("payment_receipt_url", urls).limit(1).maybeSingle();
      return Boolean(cart);
    }
    if (folder === "group-payment-receipts") {
      if (!globalAdmin && !roles.manager && !roles.cashier) return false;
      const { data: participant } = await admin.from("group_order_participants")
        .select("session_id").in("payment_receipt_url", urls).limit(1).maybeSingle();
      if (!participant) return false;
      const { data } = await admin.from("group_order_sessions").select("id").eq("id", participant.session_id).eq("restaurant_id", id).maybeSingle();
      return Boolean(data);
    }
    if (folder === "riders") {
      if (!globalAdmin && !roles.manager) return false;
      const { data } = await admin.from("rider_applications")
        .select("ci_front_url,ci_back_url,ruat_front_url,ruat_back_url,owner_document_url,plate_photo_url,payment_proof_url")
        .eq("restaurant_id", id)
        .or(["ci_front_url", "ci_back_url", "ruat_front_url", "ruat_back_url", "owner_document_url", "plate_photo_url", "payment_proof_url"]
          .map(column => `${column}.eq.${url}`).join(","))
        .limit(1).maybeSingle();
      return Boolean(data);
    }
    if (folder !== "support" || !recordId) return false;
    return canReadSupportAttachment(admin, userId, recordId, url, globalAdmin || roles.manager, id);
  }

  if (scope !== "platform" || kind !== "private") return false;
  if (id === "support" && folder) return canReadSupportAttachment(admin, userId, folder, url, globalAdmin, null);
  if (id === "owner-billing" && folder && (globalAdmin || folder === userId)) {
    const { data } = await admin.from("owner_platform_payment_cycles").select("id").eq("owner_user_id", folder).eq("proof_url", url).limit(1).maybeSingle();
    return Boolean(data);
  }
  if (id === "branch-requests" && folder === "proofs" && recordId && (globalAdmin || recordId === userId)) {
    const { data } = await admin.from("owner_branch_capacity_requests").select("id").eq("owner_user_id", recordId).eq("payment_proof_url", url).limit(1).maybeSingle();
    return Boolean(data);
  }
  if (id === "payments" && folder) {
    if (!globalAdmin && !(await restaurantRoles(admin, folder, userId)).manager) return false;
    const { data } = await admin.from("restaurant_platform_payment_cycles").select("id").eq("restaurant_id", folder).eq("proof_url", url).limit(1).maybeSingle();
    return Boolean(data);
  }
  if (id === "riders" && folder === "renewals" && recordId) {
    const riderId = path.split("/")[4];
    if (!riderId || (!globalAdmin && !(await restaurantRoles(admin, recordId, userId)).manager)) return false;
    const { data } = await admin.from("rider_renewal_requests").select("id").eq("restaurant_id", recordId)
      .eq("restaurant_rider_id", riderId).eq("payment_proof_url", url).limit(1).maybeSingle();
    return Boolean(data);
  }
  return false;
}

async function canReadSupportAttachment(admin: Admin, userId: string, ticketId: string, url: string, canManage: boolean, restaurantId: string | null) {
  const [{ data: ticket }, { data: attachment }] = await Promise.all([
    admin.from("support_tickets").select("restaurant_id,created_by").eq("id", ticketId).maybeSingle(),
    admin.from("support_ticket_attachments").select("id").eq("ticket_id", ticketId).eq("file_url", url).limit(1).maybeSingle(),
  ]);
  return Boolean(ticket && attachment && ticket.restaurant_id === restaurantId && (canManage || ticket.created_by === userId));
}
