"use client";

import Link from "next/link";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { signInAction } from "@/app/admin/actions";
import { BrandLoadingOverlay } from "@/components/ui/BrandLoadingOverlay";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";

export function AdminLoginFormClient() {
  return (
    <form action={signInAction} className="mt-6 space-y-4" data-navigation-feedback="off">
      <LoginFields />
    </form>
  );
}

function LoginFields() {
  const { pending } = useFormStatus();
  const [googlePending, setGooglePending] = useState(false);
  const [googleError, setGoogleError] = useState("");

  async function signInWithGoogle() {
    setGooglePending(true);
    setGoogleError("");

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/admin")}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (error) {
        setGoogleError("No se pudo abrir Google. Revisa la configuración de Supabase.");
        setGooglePending(false);
      }
    } catch {
      setGoogleError("No se pudo abrir Google. Intenta nuevamente.");
      setGooglePending(false);
    }
  }

  return (
    <>
      <button
        className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text)] shadow-[var(--shadow-card)] transition duration-150 hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-60"
        disabled={pending || googlePending}
        onClick={signInWithGoogle}
        type="button"
      >
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-[#4285F4] ring-1 ring-black/10">G</span>
        {googlePending ? "Abriendo Google..." : "Continuar con Google"}
      </button>

      {googleError ? (
        <p role="alert" className="rounded-[var(--radius-control)] border border-[rgb(220_38_38_/_0.2)] bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-danger-strong)]">
          {googleError}
        </p>
      ) : null}

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs font-medium text-[var(--muted)]">
        <span className="h-px bg-[var(--border)]" />
        o ingresa con tu correo
        <span className="h-px bg-[var(--border)]" />
      </div>

      <fieldset className="space-y-3 disabled:pointer-events-none disabled:opacity-60" disabled={pending || googlePending}>
        <label className="block space-y-1.5">
          <span className="block text-xs font-medium text-[var(--color-secondary-text)]">Correo electrónico</span>
          <Input autoComplete="email" name="email" placeholder="correo@restaurante.com" required type="email" />
        </label>
        <label className="block space-y-1.5">
          <span className="block text-xs font-medium text-[var(--color-secondary-text)]">Contraseña</span>
          <PasswordInput autoComplete="current-password" name="password" placeholder="Ingresa tu contraseña" required />
        </label>
      </fieldset>

      <div className="space-y-2 pt-1">
        <Button className="w-full" disabled={pending || googlePending} size="lg" type="submit">
          {pending ? null : <LogIn className="h-4 w-4" />}
          {pending ? "Ingresando..." : "Ingresar"}
        </Button>

        <Link
          className={cn(buttonClasses("ghost", "w-full", "md"), (pending || googlePending) && "pointer-events-none opacity-60")}
          aria-disabled={pending || googlePending}
          href="/"
        >
          Volver al inicio
        </Link>
      </div>

      {pending ? <BrandLoadingOverlay title="Ingresando al panel" description="Validando tu acceso." /> : null}
      {googlePending ? <BrandLoadingOverlay title="Abriendo Google" description="Redirigiendo al acceso seguro." /> : null}
    </>
  );
}
