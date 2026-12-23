import crypto from "node:crypto";
import { z } from "zod";
import { checked, cors, failure, json, PosError, session } from "../_shared";

export const runtime = "nodejs";
export const maxDuration = 30;

const requestSchema = z.object({
  confirmation: z.literal("ELIMINAR"),
});

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  try {
    const auth = await session(request);
    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new PosError("Solicitud invalida.", 400);
    }

    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new PosError("Confirma escribiendo ELIMINAR para continuar.", 400);
    }

    if (auth.profile.global_role === "superadmin") {
      throw new PosError(
        "Las cuentas de superadministrador no se eliminan desde el POS. Gestiona este cambio desde administracion.",
        409,
      );
    }

    const userId = auth.profile.id;
    const owned = checked(await auth.admin.from("restaurants").select("id,name").eq("owner_user_id", userId).limit(1));
    if (owned?.length) {
      throw new PosError("Tu cuenta es titular de un restaurante. Solicita su cierre o transfiere la titularidad desde yopido.shop/eliminar-restaurante.", 409);
    }
    const adminRestaurants = auth.restaurants.filter((restaurant) => restaurant.role === "restaurant_admin");
    for (const restaurant of adminRestaurants) {
      const otherAdmins = checked(
        await auth.admin
          .from("restaurant_memberships")
          .select("id")
          .eq("restaurant_id", restaurant.id)
          .eq("role", "restaurant_admin")
          .eq("is_active", true)
          .neq("user_id", userId)
          .limit(1),
      );
      if (!otherAdmins?.length) {
        throw new PosError(
          `Eres el unico administrador activo de ${restaurant.name}. Asigna otro administrador antes de eliminar tu cuenta o escribe a yopido.shop@gmail.com.`,
          409,
        );
      }
    }

    // Disconnect push tokens, staff table scans, table assignments, and memberships first.
    const cleanup = await Promise.all([
      auth.admin.from("restaurant_pos_push_tokens").delete().eq("user_id", userId),
      auth.admin.from("waiter_table_scans").delete().eq("waiter_user_id", userId),
      auth.admin.from("waiter_table_assignments").delete().eq("waiter_user_id", userId),
      auth.admin
        .from("restaurant_memberships")
        .update({ is_active: false })
        .eq("user_id", userId),
    ]);

    for (const result of cleanup) checked(result);

    const deleteResult = await auth.admin.auth.admin.deleteUser(userId);
    if (!deleteResult.error) {
      return json({
        ok: true,
        mode: "deleted",
        message: "Tu cuenta y tus datos personales fueron eliminados de forma permanente.",
      });
    }

    if (deleteResult.error.status !== 500 || !/database error deleting user/i.test(deleteResult.error.message)) {
      throw new PosError("No pudimos completar la eliminación. Intenta nuevamente o contacta a soporte.", 503);
    }

    // If operational/fiscal foreign keys (e.g. historical cash sessions or table visits)
    // prevent hard-deleting the auth row, scrub all personal profile fields and permanently
    // lock + scramble the auth identity so sign-in can never recover the account.
    const now = new Date().toISOString();
    const deletedEmail = `deleted+${userId.replaceAll("-", "")}@deleted.yopido.invalid`;
    const randomPassword = `${crypto.randomUUID()}${crypto.randomUUID()}Aa1!`;

    const [profileScrub, authLock] = await Promise.all([
      auth.admin
        .from("profiles")
        .update({
          full_name: "Cuenta eliminada",
          email: deletedEmail,
          phone: null,
          document_number: null,
          document_number_normalized: null,
          birth_date: null,
          updated_at: now,
        })
        .eq("id", userId),
      auth.admin.auth.admin.updateUserById(userId, {
        email: deletedEmail,
        email_confirm: false,
        password: randomPassword,
        ban_duration: "876000h",
        user_metadata: { account_deleted_at: now },
        app_metadata: { provider: "email", providers: ["email"], account_deleted: true },
      }),
    ]);

    if (profileScrub.error || authLock.error) {
      throw new PosError(
        "No pudimos completar la eliminacion automatica. Escribe a yopido.shop@gmail.com para finalizarla.",
        500,
      );
    }

    return json({
      ok: true,
      mode: "anonymized",
      message:
        "Tu cuenta fue cerrada y tus datos personales fueron eliminados. Los registros contables del comercio se conservan disociados por obligacion legal.",
    });
  } catch (error) {
    return failure(error);
  }
}
