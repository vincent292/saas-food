import { LockKeyhole, ShieldCheck } from "lucide-react";
import { AdminLoginFormClient } from "@/components/auth/AdminLoginFormClient";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Card } from "@/components/ui/Card";

const errorMessages: Record<string, string> = {
  invalid: "Revisa tu correo y contraseña.",
  auth: "Correo o contraseña incorrectos.",
  session: "No se pudo validar la sesión.",
  "no-access": "Este usuario no tiene un restaurante activo asignado.",
  "access-check": "No se pudo comprobar el acceso en este momento. Intenta ingresar nuevamente.",
  "superadmin-required": "Esta consola requiere usuario superadmin.",
  "customer-account": "Esta cuenta es de cliente para pedidos. Usa Mi cuenta en la página pública.",
  "rate-limit": "Demasiados intentos. Espera 15 minutos antes de volver a ingresar.",
  "business-account-required": "Ese correo de Google no está vinculado a una cuenta administrativa.",
  "email-mismatch": "El correo de Google no coincide con el correo administrativo vinculado.",
  "missing-code": "Google no devolvió un código válido. Intenta nuevamente.",
  "session-error": "No se pudo recuperar la sesión de Google.",
  error: "No se pudo iniciar sesión con Google.",
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-[var(--color-surface)] px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgb(18_53_91_/_0.07)_0%,transparent_52%)]"
      />
      <div className="relative z-10 w-full max-w-[420px]">
        <div className="mb-6 flex justify-center">
          <BrandLogo className="h-8 w-auto max-w-[190px]" priority variant="light" />
        </div>

        <Card className="rounded-[var(--radius-dialog)] p-6 shadow-[var(--shadow-elevated)] sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Consola comercial</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-[-0.025em] text-[var(--text)]">Ingreso administrativo</h1>
            </div>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
              <LockKeyhole className="h-4 w-4" />
            </span>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            Accede al panel de superadmin, dueños de negocio o gestión operativa por sucursal.
          </p>

          {error ? (
            <div
              role="alert"
              className="mt-4 rounded-[var(--radius-control)] border border-[rgb(220_38_38_/_0.2)] bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-danger-strong)]"
            >
              {errorMessages[error] ?? "No se pudo iniciar sesión. Revisa los datos y el estado del restaurante."}
            </div>
          ) : null}

          <AdminLoginFormClient />
        </Card>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-[var(--muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
          Acceso protegido para equipos y sucursales de yopido.shop
        </p>
      </div>
    </main>
  );
}
