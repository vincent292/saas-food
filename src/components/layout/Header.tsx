import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Store } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PublicThemeToggle } from "@/components/public-theme/PublicThemeToggle";
import { buttonClasses } from "@/components/ui/Button";
import { publicRestaurantOrderPath, publicRestaurantPath } from "@/lib/utils/public-routes";
import type { Restaurant } from "@/types/restaurant.types";

export function Header({ restaurant, cartCount = 0, showCart = true }: { restaurant: Restaurant; cartCount?: number; showCart?: boolean }) {
  const hasLogoImage = restaurant.logoUrl.startsWith("http") || restaurant.logoUrl.startsWith("/");

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--color-card-elevated)] backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link className="flex min-w-0 flex-1 items-center gap-3" href={publicRestaurantPath(restaurant.slug)}>
          <span className="relative grid h-10 w-10 shrink-0 overflow-hidden rounded-[var(--radius-control)] bg-[var(--primary)] text-xs font-semibold text-[var(--color-on-primary)] ring-1 ring-[var(--border)]">
            {hasLogoImage ? (
              <Image alt={restaurant.name} className="object-cover" fill sizes="40px" src={restaurant.logoUrl} />
            ) : (
              <span className="grid place-items-center">{restaurant.logoUrl}</span>
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[var(--text)]">{restaurant.name}</span>
            <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
              <Store className="h-3 w-3 shrink-0" />
              <span className="truncate">{restaurant.city}</span>
            </span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            aria-label="Volver a yopido.shop"
            className="hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 shadow-[var(--shadow-card)] transition hover:border-[var(--color-border-strong)] lg:inline-flex"
            href="/"
          >
            <BrandLogo className="h-4 w-auto" variant="light" />
          </Link>
          <PublicThemeToggle compact />
          {showCart ? (
            <Link className={buttonClasses("primary", "relative min-h-9 px-3", "sm")} href={publicRestaurantOrderPath(restaurant.slug)} title="Carrito">
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Pedido</span>
              {cartCount ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded bg-[#C7F000] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#0B1F36]">
                  {cartCount}
                </span>
              ) : null}
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
