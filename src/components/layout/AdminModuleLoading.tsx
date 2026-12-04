import { Card } from "@/components/ui/Card";
import { Skeleton, SkeletonCard, SkeletonTable } from "@/components/ui/Skeleton";

export function AdminModuleLoading({
  stats = 4,
  tabs = 0,
  rows = 6,
  actions = 2,
}: {
  stats?: number;
  tabs?: number;
  rows?: number;
  actions?: number;
}) {
  return (
    <div aria-busy="true" aria-live="polite" className="ui-module-loading space-y-5" role="status">
      <span className="sr-only">Cargando contenido…</span>
      <Card className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-full max-w-xs" />
            <Skeleton className="h-3.5 w-full max-w-lg" />
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: actions }).map((_, index) => (
              <Skeleton className="h-10 w-28 rounded-[var(--radius-control)]" key={index} />
            ))}
          </div>
        </div>
      </Card>

      {stats > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: stats }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      ) : null}

      {tabs > 0 ? (
        <div className="flex gap-2 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-2">
          {Array.from({ length: tabs }).map((_, index) => (
            <Skeleton className="h-9 w-24 shrink-0 rounded-[var(--radius-control)]" key={index} />
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <SkeletonTable rows={rows} />

        <Card className="space-y-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-24 w-full rounded-[var(--radius-control)]" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <Skeleton className="h-9 w-9 shrink-0 rounded-[var(--radius-control)]" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-2.5 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
