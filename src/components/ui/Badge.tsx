import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone = "brand" | "neutral" | "lime" | "success" | "warning" | "danger" | "info";

const toneClasses: Record<BadgeTone, string> = {
  brand: "border-[var(--color-primary-100)] bg-[var(--primary-light)] text-[var(--primary)]",
  neutral: "border-[var(--border)] bg-[var(--color-surface)] text-[var(--color-secondary-text)]",
  lime: "border-[rgb(63_91_0_/_0.18)] bg-[var(--accent-soft)] text-[var(--accent-ink)]",
  success: "border-[rgb(5_150_105_/_0.2)] bg-[var(--color-success-soft)] text-[var(--color-success-strong)]",
  warning: "border-[rgb(217_119_6_/_0.22)] bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]",
  danger: "border-[rgb(220_38_38_/_0.2)] bg-[var(--color-danger-soft)] text-[var(--color-danger-strong)]",
  info: "border-[rgb(37_99_235_/_0.2)] bg-[var(--color-info-soft)] text-[var(--color-info-strong)]",
};

const dotClasses: Record<BadgeTone, string> = {
  brand: "bg-[var(--primary)]",
  neutral: "bg-[var(--muted)]",
  lime: "bg-[var(--accent-ink)]",
  success: "bg-[var(--color-success)]",
  warning: "bg-[var(--color-warning)]",
  danger: "bg-[var(--color-danger)]",
  info: "bg-[var(--color-info)]",
};

export function Badge({
  className,
  tone = "brand",
  dot = false,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "ui-badge inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-badge)] border px-2 py-0.5 text-xs font-medium",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden="true" className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClasses[tone])} /> : null}
      {children}
    </span>
  );
}
