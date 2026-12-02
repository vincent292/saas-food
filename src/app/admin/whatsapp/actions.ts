"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { platformWhatsAppService } from "@/lib/services/platform-whatsapp.service";
import { createClient } from "@/lib/supabase/server";
import { catalogPilotModels } from "../../../../supabase/functions/_shared/whatsapp-catalog-models";

const settingsSchema = z.object({
  botEnabled: z.boolean(),
  responseTone: z.enum(["friendly", "direct", "formal"]),
  welcomeMessage: z.string().trim().max(600),
  restaurantPickerMessage: z.string().trim().max(600),
  fallbackMessage: z.string().trim().max(600),
  humanHandoffMessage: z.string().trim().max(600),
  draftTimeoutMinutes: z.coerce.number().int().min(5).max(120),
});

async function requireSuperadmin() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/admin/login?error=session");
  }

  const { data: profile } = await supabase.from("profiles").select("global_role").eq("id", data.user.id).maybeSingle();
  if (profile?.global_role !== "superadmin") {
    redirect("/admin?error=superadmin-required");
  }

  return { supabase, user: data.user };
}

export async function savePlatformWhatsAppSettingsAction(formData: FormData) {
  const { user } = await requireSuperadmin();
  const parsed = settingsSchema.safeParse({
    botEnabled: formData.get("botEnabled") === "on",
    responseTone: formData.get("responseTone"),
    welcomeMessage: formData.get("welcomeMessage") ?? "",
    restaurantPickerMessage: formData.get("restaurantPickerMessage") ?? "",
    fallbackMessage: formData.get("fallbackMessage") ?? "",
    humanHandoffMessage: formData.get("humanHandoffMessage") ?? "",
    draftTimeoutMinutes: formData.get("draftTimeoutMinutes") ?? 20,
  });

  if (!parsed.success) {
    redirect("/admin/whatsapp?error=invalid-settings");
  }

  const result = await platformWhatsAppService.saveSettings({
    ...parsed.data,
    userId: user.id,
  });

  revalidatePath("/admin/whatsapp");
  redirect(result.ok ? "/admin/whatsapp?saved=1" : `/admin/whatsapp?error=${result.error}`);
}

export async function saveCatalogPilotModelAction(formData: FormData) {
  const { supabase, user } = await requireSuperadmin();
  const model = z.enum(catalogPilotModels).safeParse(formData.get("catalogPilotModel"));
  if (!model.success) redirect("/admin/whatsapp?pilot=error");

  const { data, error } = await supabase.from("platform_whatsapp_settings")
    .update({ catalog_pilot_model: model.data, updated_by: user.id }).eq("id", "default").select("id").maybeSingle();
  if (error || !data) redirect("/admin/whatsapp?pilot=error");
  revalidatePath("/admin/whatsapp");
  redirect("/admin/whatsapp?pilot=saved");
}
