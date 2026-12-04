import type { ReactNode } from "react";
import { Card } from "./Card";

export function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: ReactNode;
}) {
  return (
    <Card className="ui-stat-card flex min-w-0 items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--muted)]">{label}</p>
        <p className="mt-2 truncate text-2xl font-semibold tabular-nums tracking-[-0.03em] text-[var(--text)] sm:text-[1.75rem]">{value}</p>
        {detail ? <p className="mt-1.5 text-xs text-[var(--color-secondary-text)]">{detail}</p> : null}
      </div>
      {icon ? (
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          {icon}
        </div>
      ) : null}
    </Card>
  );
}
