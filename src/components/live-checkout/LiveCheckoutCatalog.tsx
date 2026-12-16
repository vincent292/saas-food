"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatMoney } from "@/lib/utils/money";
import type { CartSelection } from "@/lib/live-checkout/types";
import type { Product, ProductConfiguration } from "@/types/product.types";

const ProductOptionModal = dynamic(() => import("@/components/public-menu/PublicRestaurantOrderClient").then((module) => module.ProductOptionModal));

export function LiveCheckoutCatalog({ products, configuration, currency, disabled, onAdd }: {
  products: Product[]; configuration: ProductConfiguration; currency: string;
  disabled: boolean; onAdd: (item: CartSelection) => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const filtered = products.filter((product) => product.name.toLowerCase().includes(search.trim().toLowerCase()));
  function configurationFor(product: Product) {
    return {
      variants: configuration.variants.filter((item) => item.productId === product.id),
      optionGroups: configuration.optionGroups.filter((item) => item.productId === product.id),
    };
  }

  return (
    <div className="space-y-3">
      <Input aria-label="Buscar en el menú" placeholder="Buscar producto" value={search} onChange={(event) => setSearch(event.target.value)} />
      {filtered.length === 0 && <p className="py-4 text-sm text-[var(--muted)]">No encontramos productos.</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {filtered.map((product) => (
          <li className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3" key={product.id}>
            <div className="min-w-0">
              <p className="break-words font-semibold">{product.name}</p>
              <p className="text-sm text-[var(--muted)]">{formatMoney(product.price, currency)}</p>
            </div>
            <Button type="button" variant="secondary" disabled={disabled} aria-label={`Añadir ${product.name}`} onClick={() => {
              const options = configurationFor(product);
              if (options.variants.length || options.optionGroups.length) setSelected(product);
              else onAdd({ productId: product.id, quantity: 1, optionIds: [] });
            }}>Añadir</Button>
          </li>
        ))}
      </ul>
      {selected && <ProductOptionModal allowShare={false} product={selected} config={configurationFor(selected)} onClose={() => setSelected(null)}
        onAdd={(product, variant, options) => {
          setSelected(null);
          onAdd({ productId: product.id, variantId: variant?.id, optionIds: options.map((option) => option.id), quantity: 1 });
        }} />}
    </div>
  );
}
