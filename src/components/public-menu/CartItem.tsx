import { Trash2 } from "lucide-react";
import { formatMoney } from "@/lib/utils/money";
import { QuantitySelector } from "./QuantitySelector";

export function CartItem({ name, price, quantity }: { name: string; price: number; quantity: number }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-3.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--text)]">{name}</p>
        <p className="mt-0.5 text-xs tabular-nums text-[var(--muted)]">{formatMoney(price)}</p>
        <div className="mt-2">
          <QuantitySelector quantity={quantity} />
        </div>
      </div>
      <button
        className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] text-[var(--muted)] transition hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger-strong)]"
        title="Eliminar"
        type="button"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
