"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deletionAdmin, deletionActor, previewDeletion, processRestaurantDeletion, verifyDeletionPassword } from "@/lib/services/restaurant-deletion.service";

const schema = z.object({ id: z.string().uuid(), slug: z.string().min(1), version: z.string().min(1), password: z.string().min(1) });

function destination(id: string) {
  return `/eliminar-restaurante?id=${encodeURIComponent(id)}`;
}

export async function startRestaurantDeletion(form: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/eliminar-restaurante?error=invalid");
  const { id, slug, version, password } = parsed.data;
  let errorMessage: string | undefined;
  try {
    if (process.env.RESTAURANT_DELETION_DISABLED === "true") throw new Error("deletion-disabled");
    const actor = await verifyDeletionPassword(password);
    const preview = await previewDeletion(id, actor.id);
    const immediate = form.get("immediate") === "on";
    const includeOwner = form.get("includeOwner") === "on";
    if (includeOwner && form.get("ownerAuthorization") !== "on") throw new Error("owner-authorization");
    if (immediate && !preview.superadmin) throw new Error("deletion-forbidden");
    const { data, error } = await deletionAdmin().rpc("request_restaurant_deletion", {
      p_id: id, p_actor: actor.id, p_slug: slug, p_version: version, p_include_owner: includeOwner, p_immediate: immediate,
    });
    if (error) throw new Error(error.message);
    if (immediate) await processRestaurantDeletion(data);
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "deletion-failed";
  }
  revalidatePath("/admin/restaurantes");
  revalidatePath("/admin/restauracion");
  redirect(destination(id) + (errorMessage ? `&error=${encodeURIComponent(errorMessage)}` : ""));
}

export async function cancelRestaurantDeletion(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) redirect("/eliminar-restaurante?error=invalid");
  const actor = await deletionActor();
  const { error } = await deletionAdmin().rpc("cancel_restaurant_deletion", { p_id: id.data, p_actor: actor.id });
  redirect(destination(id.data) + (error ? "&error=cancel-failed" : ""));
}

export async function retryRestaurantDeletion(form: FormData) {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) redirect("/eliminar-restaurante?error=invalid");
  const actor = await deletionActor();
  const preview = await previewDeletion(id.data, actor.id);
  if (!preview.superadmin || !preview.request) redirect(destination(id.data) + "&error=deletion-forbidden");
  await processRestaurantDeletion(preview.request.id);
  redirect(destination(id.data));
}
