import { notFound } from "next/navigation";
import { UsersRound } from "lucide-react";
import { createGroupOrderSessionAction } from "@/app/r/actions";
import { BrasaOrderSurface } from "@/components/public-menu/BrasaOrderLayout";
import { presentBrasaRestaurant } from "@/lib/utils/brasa-demo";
import { readBrasaTheme } from "@/lib/utils/brasa-theme.server";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { restaurantService } from "@/lib/services/restaurant.service";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

const errorMessages: Record<string, string> = {
  invalid: "Revisa el nombre del host.",
  "rate-limit": "Demasiados intentos. Espera un momento.",
  "service-role-required": "Falta configuracion segura del servidor.",
  "qr-size": "El QR debe pesar menos de 5 MB.",
  "qr-type": "El QR debe ser PNG, JPG, WebP o AVIF.",
  "group-full": "Este Yopido Grupal ya alcanzo el limite de participantes.",
  create: "No se pudo crear el Yopido Grupal.",
};

export default async function NewGroupOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string }>;
  searchParams: Promise<{ error?: string; estilo?: string }>;
}) {
  const [{ restaurantSlug }, { error, estilo }] = await Promise.all([params, searchParams]);
  const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);

  if (!restaurant) {
    notFound();
  }

  const theme = await readBrasaTheme(restaurant.slug, estilo);
  const displayRestaurant = presentBrasaRestaurant(restaurant);
  return (
    <BrasaOrderSurface theme={theme}>
      <main data-legal-footer-surface="soft" className="min-h-screen bg-[linear-gradient(180deg,var(--color-surface)_0%,var(--background)_55%,var(--color-surface)_100%)] px-4 py-6 text-[var(--text)]">
        <div className="mx-auto max-w-2xl space-y-5">
          <a className="inline-flex items-center text-sm font-black text-[var(--primary)]" href={publicRestaurantPath(restaurant.slug)}>
            Volver al menu
          </a>
          <Card className="space-y-5">
            <span className="grid h-14 w-14 place-items-center rounded-[var(--radius-control)] bg-[var(--primary-light)] text-[var(--primary)]">
              <UsersRound className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-black uppercase text-[var(--primary)]">{displayRestaurant.name}</p>
              <h1 className="mt-1 text-3xl font-black leading-tight sm:text-4xl">Crear Yopido Grupal</h1>
              <p className="mt-2 text-sm font-semibold leading-6 text-[var(--muted)]">
                Comparte el enlace y cada persona paga su parte directamente a cada local. Al cerrar entran solo las partes pagadas o asumidas en efectivo.
              </p>
            </div>

            {error ? (
              <div className="rounded-[var(--radius-control)] bg-[var(--color-danger-soft)] p-3 text-sm font-black text-[var(--color-danger-strong)]">
                {errorMessages[error] ?? "No se pudo completar la accion."}
              </div>
            ) : null}

            <form action={createGroupOrderSessionAction} className="grid gap-3">
              <input name="restaurantSlug" type="hidden" value={restaurant.slug} />
              <Input name="hostName" placeholder="Nombre del host" required />
              <Input inputMode="tel" name="hostPhone" placeholder="WhatsApp del host opcional" />
              <input name="collectMode" type="hidden" value="restaurant_collects" />
              <label className="flex items-start gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-3 text-sm font-black">
                <input className="mt-0.5 h-4 w-4" name="multisiteEnabled" type="checkbox" />
                <span><span className="block">Permitir locales múltiples</span><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">El grupo podrá pedir de hasta tres locales y organizar una sola ruta de delivery.</span></span>
              </label>
              <p className="rounded-xl bg-[var(--accent-soft)] p-3 text-sm font-bold text-[var(--primary)]">Sin QR por foto ni comprobantes. El banco verifica cada pago y el delivery se paga por separado.</p>
              <button className={buttonClasses("primary", "min-h-12 w-full")} type="submit">
                Crear Yopido Grupal
              </button>
            </form>
          </Card>
        </div>
      </main>
    </BrasaOrderSurface>
  );
}
