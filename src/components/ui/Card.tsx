import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export function Card({
  className,
  interactive = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "ui-surface rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-5",
        interactive && "transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)]",
        className,
      )}
      {...props}
    />
  );
}
