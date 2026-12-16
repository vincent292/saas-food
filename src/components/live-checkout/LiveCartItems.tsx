"use client";

import { Button } from "@/components/ui/Button";
import { formatMoney } from "@/lib/utils/money";
import type { LiveCart } from "@/lib/live-checkout/types";

export function LiveCartItems({ cart, currency, disabled, onQuantity }: {
  cart: LiveCart; currency: string; disabled: boolean; onQuantity: (index: number, quantity: number) => void;
}) {
  return (
    <ul className="divide-y divide-[var(--border)]">
      {cart.items.map((item, index) => (
        <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={index}>
          <div className="min-w-24 flex-1">
            <p className="break-words font-semibold">{item.name}</p>
            {item.details && <p className="break-words text-sm text-[var(--muted)]">{item.details}</p>}
            <p className="text-sm tabular-nums">{formatMoney(item.quantity * item.price, currency)}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" disabled={disabled} aria-label={`Quitar una unidad de ${item.name}`} onClick={() => onQuantity(index, item.quantity - 1)}>−</Button>
            <span className="min-w-5 text-center tabular-nums">{item.quantity}</span>
            <Button type="button" variant="secondary" disabled={disabled || item.quantity >= 99} aria-label={`Añadir una unidad de ${item.name}`} onClick={() => onQuantity(index, item.quantity + 1)}>+</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
