import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
export type ButtonSize = "sm" | "md" | "lg";

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1.5 text-xs",
  md: "min-h-10 px-4 py-2 text-sm",
  lg: "min-h-11 px-5 py-2.5 text-sm",
};

export function buttonClasses(variant: ButtonVariant = "primary", className?: string, size: ButtonSize = "md") {
  return cn(
    "ui-button inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium tracking-[-0.01em] transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:pointer-events-none disabled:opacity-50",
    sizeClasses[size],
    variant === "primary" && "bg-[var(--primary)] text-[var(--color-on-primary)] shadow-[var(--shadow-card)] hover:bg-[var(--primary-dark)]",
    variant === "secondary" && "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-card)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]",
    variant === "ghost" && "text-[var(--color-secondary-text)] hover:bg-[var(--color-hover)] hover:text-[var(--text)]",
    variant === "danger" && "bg-[var(--danger)] text-[var(--color-on-primary)] shadow-[var(--shadow-card)] hover:bg-[var(--color-danger-strong)]",
    variant === "accent" && "bg-[var(--accent)] text-[var(--primary-dark)] font-semibold hover:bg-[#d4f731]",
    className,
  );
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={buttonClasses(variant, className, size)} {...props} />;
}
