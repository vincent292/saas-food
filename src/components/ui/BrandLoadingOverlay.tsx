import Image from "next/image";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function BrandLoadingCard({ title, description, className }: { title: string; description?: string; className?: string }) {
  return (
    <div className={cn("ui-loading-card w-full max-w-sm rounded-[var(--radius-dialog)] border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-[var(--text)] shadow-[var(--shadow-panel)]", className)}>
      <Image alt="yopido.shop" className="mx-auto h-7 w-auto object-contain" height={40} priority src="/brand/yopido-logo-monochrome-blue.png" width={170} />
      <div className="mx-auto mt-5 grid h-10 w-10 place-items-center rounded-full bg-[var(--primary-light)] text-[var(--primary)]">
        <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />
      </div>
      <p className="mt-4 text-base font-semibold tracking-[-0.015em] text-[var(--text)]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-[30ch] text-sm leading-relaxed text-[var(--muted)]">
        {description ?? "Estamos preparando tu espacio. Espera un momento para continuar."}
      </p>
    </div>
  );
}

export function BrandLoadingOverlay({ title, description, zIndexClassName = "z-[140]" }: { title: string; description?: string; zIndexClassName?: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className={cn("fixed inset-0 grid cursor-wait place-items-center bg-[rgb(8_23_41_/_0.42)] px-4 backdrop-blur-[3px]", zIndexClassName)} role="status">
      <BrandLoadingCard title={title} description={description} />
    </div>
  );
}
