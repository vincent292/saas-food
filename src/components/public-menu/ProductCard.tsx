import Image from "next/image";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { defaultProductImage } from "@/lib/utils/default-images";
import { formatMoney } from "@/lib/utils/money";
import { productImageFitStyle } from "@/lib/utils/product-image-fit";
import type { Product } from "@/types/product.types";
import { AddToCartButton } from "./AddToCartButton";

export function ProductCard({ product, currency = "BOB" }: { product: Product; currency?: string }) {
  const imageUrl = product.imageUrl || defaultProductImage;

  return (
    <Card className="group overflow-hidden p-0" interactive>
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--color-surface)]">
        <Image
          alt={product.name}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          height={420}
          sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
          src={imageUrl}
          style={productImageFitStyle(product)}
          width={560}
        />
        {product.isPromotion ? (
          <Badge className="absolute left-2.5 top-2.5 shadow-xs" tone="lime">
            Promo
          </Badge>
        ) : null}
      </div>
      <div className="flex flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--text)]">{product.name}</h3>
        {product.description ? <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">{product.description}</p> : null}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <p className="text-base font-semibold tabular-nums text-[var(--text)]">
            {formatMoney(product.price, currency)}
            {product.compareAtPrice ? (
              <span className="ml-1.5 text-xs font-normal text-[var(--muted)] line-through">{formatMoney(product.compareAtPrice, currency)}</span>
            ) : null}
          </p>
          <AddToCartButton product={{ productId: product.id, name: product.name, price: product.price, imageUrl }} />
        </div>
      </div>
    </Card>
  );
}
