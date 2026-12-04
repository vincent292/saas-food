import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function SectionTitle({
  title,
  description,
  action,
  eyebrow,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div className={cn("ui-section-title flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">{eyebrow}</p> : null}
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-xl">{title}</h2>
        {description ? <p className="mt-1 max-w-[68ch] text-sm leading-relaxed text-[var(--muted)]">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
