import { Skeleton } from "@/components/ui/Skeleton";

export default function HomeLoading() {
  return (
    <main className="public-brand-theme min-h-screen bg-[var(--color-background)] text-[var(--color-heading)]">
      <section className="bg-[#0B1F36] px-4 pb-8 pt-4 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
            <div className="h-7 w-32 animate-pulse rounded-md bg-white/15" />
            <div className="flex gap-2">
              <div className="h-9 w-20 animate-pulse rounded-lg bg-white/10" />
              <div className="h-9 w-24 animate-pulse rounded-lg bg-white/15" />
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_360px]">
            <div className="space-y-3">
              <div className="h-5 w-44 animate-pulse rounded-full bg-white/10" />
              <div className="h-10 w-full max-w-lg animate-pulse rounded-lg bg-white/15" />
              <div className="h-11 w-full max-w-xl animate-pulse rounded-xl bg-white/20" />
            </div>
            <div className="hidden h-44 animate-pulse rounded-xl bg-white/10 lg:block" />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-56" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]" key={index}>
              <Skeleton className="h-28 w-full rounded-[var(--radius-control)]" />
              <Skeleton className="mt-3 h-4 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
