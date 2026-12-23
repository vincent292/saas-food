import "server-only";
import { randomUUID } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { deleteOwnerBillingAssets, deleteRestaurantAssets } from "@/lib/supabase/storage";
import { getActiveSupportSession } from "@/lib/services/support-impersonation.service";

export type DeletionPreview = {
  id: string;
  name: string | null;
  slug: string | null;
  superadmin: boolean;
  ownerAvailable: boolean;
  members: number;
  orders: number;
  otherRestaurants: number;
  blockers: string[];
  ownerBlockers: string[];
  version: string | null;
  request: { id: string; status: "scheduled" | "cancelled" | "database_deleted" | "completed"; executeAfter: string; includeOwner: boolean; error: string | null; completedAt: string | null } | null;
};

export function deletionAdmin() {
  const admin = createAdminClient();
  if (!admin) throw new Error("service-role-required");
  return admin;
}

export async function deletionActor() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("session-required");
  if (await getActiveSupportSession(data.user.id)) throw new Error("deletion-forbidden");
  return data.user;
}

export async function verifyDeletionPassword(password: string) {
  const actor = await deletionActor();
  if (!actor.email || !password) throw new Error("password-required");
  const verifier = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await verifier.auth.signInWithPassword({ email: actor.email, password });
  if (error || data.user?.id !== actor.id) throw new Error("password-invalid");
  await verifier.auth.signOut({ scope: "local" });
  return actor;
}

export async function previewDeletion(id: string, actor: string): Promise<DeletionPreview> {
  const { data, error } = await deletionAdmin().rpc("restaurant_deletion_preview", { p_id: id, p_actor: actor });
  if (error) throw new Error(error.message);
  return data as unknown as DeletionPreview;
}

export async function listDeletionRequests(actor: string) {
  const admin = deletionAdmin();
  const profile = await admin.from("profiles").select("global_role").eq("id", actor).maybeSingle();
  if (profile.error) throw profile.error;
  let query = admin.from("restaurant_deletion_requests").select("restaurant_id,name,status,execute_after,last_error,created_at")
    .order("created_at", { ascending: false }).limit(100);
  if (profile.data?.global_role !== "superadmin") query = query.eq("owner_user_id", actor);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function deleteOwner(ownerId: string) {
  const admin = deletionAdmin();
  const [profile, restaurants, memberships, customer] = await Promise.all([
    admin.from("profiles").select("global_role").eq("id", ownerId).maybeSingle(),
    admin.from("restaurants").select("id").eq("owner_user_id", ownerId).limit(1),
    admin.from("restaurant_memberships").select("id").eq("user_id", ownerId).limit(1),
    admin.from("customer_profiles").select("id").eq("id", ownerId).maybeSingle(),
  ]);
  if (profile.error || restaurants.error || memberships.error || customer.error) throw new Error("No se pudo verificar la cuenta del titular");
  if (profile.data?.global_role === "superadmin" || restaurants.data?.length || memberships.data?.length || customer.data) {
    throw new Error("La cuenta tiene otras relaciones activas");
  }
  const lookup = await admin.auth.admin.getUserById(ownerId);
  if (lookup.error && lookup.error.status !== 404) throw new Error("No se pudo verificar la identidad");
  if (!lookup.data?.user) return;
  // Disable sign-in before removing account-specific files and the identity.
  const locked = await admin.auth.admin.updateUserById(ownerId, { ban_duration: "876000h" });
  if (locked.error) throw new Error("No se pudo bloquear la cuenta");
  await deleteOwnerBillingAssets(ownerId);
  const result = await admin.auth.admin.deleteUser(ownerId);
  if (result.error && result.error.status !== 404) throw new Error("La cuenta requiere limpieza de dependencias antes de finalizar");
}

export async function processRestaurantDeletion(requestId: string) {
  const admin = deletionAdmin();
  const token = randomUUID();
  const now = new Date().toISOString();
  const { data: request, error } = await admin.from("restaurant_deletion_requests")
    .update({ lease_token: token, last_attempt_at: now, lease_until: new Date(Date.now() + 10 * 60_000).toISOString() })
    .eq("id", requestId).in("status", ["scheduled", "database_deleted"])
    .lte("execute_after", now).or(`lease_until.is.null,lease_until.lt.${now}`).select("*").maybeSingle();
  if (error) throw error;
  if (!request) return;
  try {
    if (request.status === "scheduled") {
      const result = await admin.rpc("purge_restaurant_database", { p_request: request.id });
      if (result.error) throw new Error("La base de datos rechazó el borrado. Revisar dependencias.");
    }
    const current = await admin.from("restaurant_deletion_requests").select("*").eq("id", request.id).single();
    if (current.error) throw current.error;
    if (current.data.status !== "database_deleted") return;
    if (!current.data.slug) throw new Error("Falta el inventario de archivos");
    const shared = await admin.rpc("restaurant_deletion_shared_assets", { p_id: current.data.restaurant_id, p_slug: current.data.slug });
    if (shared.error) throw new Error("No se pudo verificar el inventario compartido");
    const protectedPaths = new Set<string>();
    for (const url of shared.data ?? []) {
      const path = decodeURIComponent(new URL(url, "https://yopido.shop").pathname);
      const start = path.indexOf("restaurants/");
      if (start >= 0) protectedPaths.add(path.slice(start));
    }
    await deleteRestaurantAssets(current.data.restaurant_id, current.data.slug, protectedPaths);
    if (current.data.include_owner && current.data.owner_user_id) await deleteOwner(current.data.owner_user_id);
    const done = await admin.from("restaurant_deletion_requests").update({
      status: "completed", completed_at: new Date().toISOString(), name: null, slug: null,
      requested_by: null, owner_user_id: current.data.include_owner ? null : current.data.owner_user_id, previous_status: null, previous_deleted_at: null,
      previous_deleted_by: null, previous_deactivated_at: null, previous_deactivated_by: null, last_error: null,
    }).eq("id", request.id).eq("lease_token", token);
    if (done.error) throw done.error;
  } catch (error) {
    const message = error instanceof Error && /cuenta|identidad|titular|base de datos|inventario/.test(error.message)
      ? error.message : "Limpieza pendiente. El proceso puede reintentarse.";
    await admin.from("restaurant_deletion_requests").update({ last_error: message, attempts: request.attempts + 1 })
      .eq("id", request.id).eq("lease_token", token);
  } finally {
    await admin.from("restaurant_deletion_requests").update({ lease_until: null, lease_token: null })
      .eq("id", request.id).eq("lease_token", token);
  }
}

export async function processDueRestaurantDeletions() {
  const admin = deletionAdmin();
  const { data, error } = await admin.from("restaurant_deletion_requests").select("id")
    .in("status", ["scheduled", "database_deleted"]).lte("execute_after", new Date().toISOString())
    .order("last_attempt_at", { ascending: true, nullsFirst: true }).order("execute_after").limit(5);
  if (error) throw error;
  for (const request of data) await processRestaurantDeletion(request.id);
  return { processed: data.length };
}
