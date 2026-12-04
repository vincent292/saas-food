import { Minus, Plus } from "lucide-react";

export function QuantitySelector({ quantity = 1 }: { quantity?: number }) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-0.5">
      <button
        className="grid h-7 w-7 place-items-center rounded-md text-[var(--color-secondary-text)] transition hover:bg-[var(--color-surface)] hover:text-[var(--text)]"
        title="Restar"
        type="button"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-6 text-center text-xs font-semibold tabular-nums text-[var(--text)]">{quantity}</span>
      <button
        className="grid h-7 w-7 place-items-center rounded-md bg-[var(--primary)] text-[var(--color-on-primary)] transition hover:bg-[var(--primary-dark)]"
        title="Sumar"
        type="button"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
