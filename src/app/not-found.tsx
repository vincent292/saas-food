import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="public-brand-theme flex min-h-[75dvh] flex-1 items-center justify-center bg-[var(--color-background)] px-4 py-12">
      <div className="w-full max-w-md rounded-[var(--radius-dialog)] border border-[var(--border)] bg-[var(--surface)] p-7 text-center shadow-[var(--shadow-elevated)] sm:p-8">
        <BrandLogo className="mx-auto h-7 w-auto" variant="light" />
        <div className="mx-auto mt-6 grid h-12 w-12 place-items-center rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          <Compass aria-hidden="true" className="h-5 w-5" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Error 404</p>
        <h1 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-2xl">
          Esta página no está disponible
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          El comercio o enlace que buscas pudo haber cambiado, estar oculto temporalmente o no existir.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link className={buttonClasses("primary", "w-full sm:w-auto")} href="/">
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio
          </Link>
          <Link className={buttonClasses("secondary", "w-full sm:w-auto")} href="/admin/login">
            Acceso comercial
          </Link>
        </div>
      </div>
    </main>
  );
}
