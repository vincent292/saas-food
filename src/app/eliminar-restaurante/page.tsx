import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { buttonClasses } from "@/components/ui/Button";
import { PendingSubmitButton } from "@/components/ui/PendingSubmitButton";
import { deletionActor, deletionAdmin, listDeletionRequests, previewDeletion } from "@/lib/services/restaurant-deletion.service";
import { cancelRestaurantDeletion, retryRestaurantDeletion, startRestaurantDeletion } from "./actions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const errors: Record<string, string> = {
  "deletion-disabled": "Las nuevas solicitudes están suspendidas temporalmente.",
  "password-invalid": "Contraseña incorrecta. Intenta nuevamente.",
  "confirmation-mismatch": "El identificador o los datos del restaurante cambiaron. Revisa la vista previa.",
  "deletion-blocked": "Hay operaciones pendientes. Resuélvelas antes de continuar.",
  "deletion-forbidden": "No tienes permiso para esta operación.",
  "owner-authorization": "Confirma la autorización del titular para incluir su cuenta.",
  "cancel-failed": "La solicitud ya no se puede cancelar.",
  "invalid": "Completa todos los campos.",
};

const labels = { scheduled: "Programada", cancelled: "Cancelada", database_deleted: "Limpiando archivos y accesos", completed: "Completada" };
const date = (value: string) => new Date(value).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "medium", timeStyle: "short" });

export default async function RestaurantDeletionPage({ searchParams }: { searchParams: Promise<{ id?: string; error?: string }> }) {
  const { id, error } = await searchParams;
  const actor = await deletionActor().catch(() => null);
  if (!actor) redirect("/admin/login");
  const admin = deletionAdmin();
  const profile = await admin.from("profiles").select("global_role").eq("id", actor.id).maybeSingle();
  if (profile.error) notFound();
  const superadmin = profile.data?.global_role === "superadmin";
  const preview = id && z.string().uuid().safeParse(id).success ? await previewDeletion(id, actor.id).catch(() => null) : null;
  if (id && !preview) notFound();
  const requests = id ? [] : await listDeletionRequests(actor.id);
  const request = preview?.request;
  const pending = request && ["scheduled", "database_deleted"].includes(request.status);
  const canStart = preview && preview.slug && preview.version && !pending && request?.status !== "completed";

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <Link className="text-sm font-bold underline" href={superadmin ? "/admin/restaurantes" : "/dueno/sucursales"}>Volver a restaurantes</Link>
      <header>
        <h1 className="text-2xl font-black sm:text-3xl">Eliminación definitiva</h1>
        <p className="mt-2 text-sm text-[var(--color-secondary-text)]">Cierra un restaurante y elimina sus datos exclusivos de Yopido.</p>
      </header>
      {error && <p role="alert" className="rounded-xl bg-[var(--color-danger-soft)] p-4 text-[var(--color-danger-strong)]">{errors[error] ?? "No se pudo completar la solicitud. Revisa los datos e intenta nuevamente."}</p>}
      {!preview ? (
        <section className="space-y-3 rounded-2xl border border-[var(--color-border)] p-5">
          <h2 className="font-black">Solicitudes de eliminación</h2>
          {requests.length === 0 && <p>No tienes solicitudes registradas.</p>}
          {requests.map(item => <Link key={item.restaurant_id + item.created_at} href={`/eliminar-restaurante?id=${item.restaurant_id}`} className="block rounded-xl border p-3">
            <strong>{item.name ?? "Restaurante eliminado"}</strong>
            <p className="text-sm">{labels[item.status]} · {date(item.execute_after)}</p>
            {item.last_error && <p className="text-sm text-[var(--color-danger-strong)]">{item.last_error}</p>}
          </Link>)}
        </section>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-[var(--color-border)] p-5">
            <h2 className="text-xl font-black">{preview.name ?? "Restaurante eliminado"}</h2>
            {preview.slug && <p>Identificador <strong className="break-all">{preview.slug}</strong></p>}
            {preview.version && <div className="grid gap-3 sm:grid-cols-3">
              <div><strong className="text-xl">{preview.orders}</strong><p className="text-sm">Pedidos</p></div>
              <div><strong className="text-xl">{preview.members}</strong><p className="text-sm">Membresías</p></div>
              <div><strong className="text-xl">{preview.otherRestaurants}</strong><p className="text-sm">Otros locales del titular</p></div>
            </div>}
            <p className="text-sm">Se eliminarán catálogo, inventario, CRM, archivos, conexiones y accesos exclusivos. Las cuentas de empleados y los demás negocios conservarán sus datos. Los registros fiscales necesarios tendrán acceso restringido. Los respaldos y los datos de proveedores externos caducan según sus respectivas políticas.</p>
            {preview.version && <a className={buttonClasses("secondary")} href={`/api/restaurant-deletion/export?id=${preview.id}`}>Descargar historial de pedidos y caja</a>}
          </section>
          {request && request.status !== "cancelled" && (
            <section className="space-y-3 rounded-2xl border p-5" role="status">
              <h2 className="font-black">{labels[request.status]}</h2>
              <p>Solicitud {request.id}</p>
              {request.status === "scheduled" && <p>Fecha de ejecución a partir del {date(request.executeAfter)} (Bolivia).</p>}
              {request.includeOwner && <p>Incluye la cuenta del titular.</p>}
              {request.error && <p className="text-sm text-[var(--color-danger-strong)]">{request.error}</p>}
              {request.status === "scheduled" && <form action={cancelRestaurantDeletion}>
                <input type="hidden" name="id" value={preview.id} />
                <PendingSubmitButton variant="secondary" pendingLabel="Cancelando…">Cancelar eliminación</PendingSubmitButton>
              </form>}
              {preview.superadmin && pending && <form action={retryRestaurantDeletion}>
                <input type="hidden" name="id" value={preview.id} />
                <PendingSubmitButton variant="secondary" pendingLabel="Procesando…">Reintentar ejecución</PendingSubmitButton>
              </form>}
            </section>
          )}
          {(canStart || (preview.superadmin && request?.status === "scheduled" && preview.version)) && <section className="space-y-4 rounded-2xl border border-red-300 p-5">
            <h2 className="text-lg font-black">Confirmar eliminación</h2>
            {preview.blockers.length > 0 && <div role="alert" className="rounded-xl bg-[var(--color-danger-soft)] p-4">
              <p className="font-bold">Resuelve estas operaciones primero</p>
              <ul className="list-disc pl-5">{preview.blockers.map(reason => <li key={reason}>{reason}</li>)}</ul>
            </div>}
            <form action={startRestaurantDeletion} className="space-y-4">
              <input type="hidden" name="id" value={preview.id} />
              <input type="hidden" name="version" value={preview.version ?? ""} />
              {preview.ownerAvailable && preview.ownerBlockers.length === 0 && !pending && <fieldset className="space-y-3 rounded-xl border p-3">
                <legend className="px-1 font-bold">Cuenta del titular</legend>
                <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5" name="includeOwner" /> Eliminar también la cuenta personal del propietario</label>
                <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5" name="ownerAuthorization" /> {preview.superadmin ? "Confirmo que la baja de la cuenta está autorizada por su titular." : "Autorizo la eliminación de mi propia cuenta."}</label>
              </fieldset>}
              {preview.ownerAvailable && preview.ownerBlockers.length > 0 && <p className="text-sm">La cuenta personal debe conservarse. {preview.ownerBlockers.join(". ")}.</p>}
              {pending && request?.includeOwner && <><input type="hidden" name="includeOwner" value="on" /><input type="hidden" name="ownerAuthorization" value="on" /></>}
              {preview.superadmin ? <label className="flex items-start gap-3 font-bold"><input type="checkbox" name="immediate" className="mt-1 h-5 w-5" defaultChecked={Boolean(pending)} /> Eliminar ahora (sin plazo de recuperación)</label> : <p className="text-sm">Tendrás 7 días para cancelar la solicitud. El restaurante dejará de operar al confirmar.</p>}
              {preview.superadmin && <p className="text-sm">Sin ejecución inmediata, la solicitud se programa para después de 7 días.</p>}
              <label className="block space-y-1 font-semibold">Escribe <strong>{preview.slug}</strong> <input required autoComplete="off" name="slug" className="block w-full rounded-lg border bg-transparent p-3" /></label>
              <label className="block space-y-1 font-semibold">Confirma tu contraseña <input required autoComplete="current-password" type="password" name="password" className="block w-full rounded-lg border bg-transparent p-3" /></label>
              <PendingSubmitButton disabled={preview.blockers.length > 0} variant="danger" pendingLabel="Procesando…">Confirmar eliminación definitiva</PendingSubmitButton>
            </form>
          </section>}
          <Link className={buttonClasses("secondary")} href="/eliminar-restaurante">Ver solicitudes</Link>
        </>
      )}
    </main>
  );
}
