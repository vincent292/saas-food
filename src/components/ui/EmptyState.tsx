import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { Card } from "./Card";
import { IllustrationAsset, type IllustrationName } from "./IllustrationAsset";

export function EmptyState({
  title,
  description,
  illustration,
  icon,
  action,
}: {
  title: string;
  description: string;
  illustration?: IllustrationName;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="ui-empty-state flex flex-col items-center justify-center gap-3 py-10 text-center">
      {illustration ? (
        <IllustrationAsset className="max-w-[200px]" name={illustration} />
      ) : (
        <div className="grid h-11 w-11 place-items-center rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          {icon ?? <Inbox aria-hidden="true" className="h-5 w-5" />}
        </div>
      )}
      <div className="space-y-1">
        <h3 className="text-base font-semibold tracking-[-0.015em] text-[var(--text)]">{title}</h3>
        <p className="mx-auto max-w-[46ch] text-sm leading-relaxed text-[var(--muted)]">{description}</p>
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </Card>
  );
}
