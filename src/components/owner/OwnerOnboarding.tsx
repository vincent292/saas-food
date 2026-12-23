import { AlertTriangle, LogOut, Plus, Sparkles, Store } from "lucide-react";
import { signOutAction } from "@/app/admin/actions";
import { OwnerRestaurantCreateFormClient } from "@/components/restaurants/OwnerRestaurantCreateFormClient";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { OwnerActivationSummary } from "@/lib/services/owner-dashboard.service";

export function OwnerOnboarding({
  activation,
  email,
  fullName,
  mode = "first",
}: {
  activation?: OwnerActivationSummary;
  email: string;
  fullName: string;
  mode?: "expansion" | "first" | "suspended";
}) {
  const isExpansion = mode === "expansion";
  const isSuspended = mode === "suspended";
  const displayName = fullName || email;

  return (
    <main className="min-h-screen bg-[var(--color-surface)] px-3 py-4 text-[var(--color-heading)] sm:px-6 sm:py-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
        {/* Compact modern owner bar */}
        <header className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:rounded-3xl sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--primary-light)] px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.08em] text-[var(--primary)]">
                {isSuspended ? <AlertTriangle className="h-3.5 w-3.5" /> : isExpansion ? <Store className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">
                  {isSuspended ? "Cuenta suspendida" : isExpansion ? "Sucursal habilitada" : "yopido.shop"}
                </span>
                <span className="sm:hidden">yopido</span>
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-[var(--color-heading)]">
                  {isSuspended
                    ? `Hola ${displayName}`
                    : isExpansion
                      ? `Expande tu negocio · ${displayName}`
                      : `Hola ${displayName}`}
                </p>
                <p className="truncate text-xs font-semibold text-[var(--muted)]">{email}</p>
              </div>
            </div>

            <form action={signOutAction} className="shrink-0 sm:hidden">
              <button
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-white px-3 text-xs font-bold text-[var(--color-heading)] transition hover:bg-[var(--color-hover)]"
                type="submit"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-3">
            {activation ? (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <MiniMetric label="Activas" value={String(activation.used)} />
                <MiniMetric label="Disponibles" value={String(activation.remaining)} />
                <MiniMetric label="Archivadas" value={String(activation.archived)} />
              </div>
            ) : null}
            <form action={signOutAction} className="hidden sm:block">
              <button
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-white px-4 text-xs font-bold text-[var(--color-heading)] transition hover:bg-[var(--color-hover)]"
                type="submit"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            </form>
          </div>
        </header>

        {isSuspended ? (
          <Card className="border-[var(--color-warning-soft)] bg-[var(--color-warning-soft)] p-6 text-sm font-semibold leading-6 text-[var(--color-warning-strong)]">
            <p className="text-lg font-black">Tu cuenta está suspendida temporalmente</p>
            <p className="mt-2">
              Mientras esté suspendida, el panel operativo y las sucursales quedan bloqueados. Contacta al superadmin para reactivar la cuenta; cuando vuelva a estar activa, tus sucursales aparecerán otra vez en el panel.
            </p>
          </Card>
        ) : isExpansion ? (
          <details className="group rounded-[28px] border border-dashed border-[var(--primary-200)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6" open>
            <summary className={buttonClasses("primary", "w-full cursor-pointer list-none sm:w-fit [&::-webkit-details-marker]:hidden")}>
              <Plus className="h-4 w-4" />
              Activar nueva sucursal
            </summary>
            <div className="mt-5">
              <OwnerRestaurantCreateFormClient
                description="Completa los datos de esta sucursal en 3 pasos. Al finalizar generaremos la contraseña temporal del responsable."
                submitLabel="Activar sucursal y abrir puertas"
                successTitle="¡Sucursal activada en yopido.shop!"
                title="Datos de la nueva sucursal"
              />
            </div>
          </details>
        ) : (
          <OwnerRestaurantCreateFormClient />
        )}
      </div>
    </main>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--color-surface)] px-3 py-1.5">
      <span className="text-[11px] font-bold uppercase text-[var(--color-secondary-text)]">{label}</span>
      <span className="text-sm font-black text-[var(--color-heading)]">{value}</span>
    </div>
  );
}
