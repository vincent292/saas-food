"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, ReceiptText, Search, UserRound } from "lucide-react";
import { PublicCustomerAccountButton } from "@/components/customer/PublicCustomerAccountButton";
import { cn } from "@/lib/utils/cn";

const publicSearchOpenEvent = "yopido:open-public-search";
const hiddenPrefixes = ["/admin", "/dueno", "/cocina", "/caja", "/delivery", "/api", "/r", "/demo"];
const hiddenPublicRoutePatterns = [/^\/[^/]+\/grupo(?:\/|$)/, /^\/[^/]+\/pago(?:\/|$)/, /^\/[^/]+\/mesa(?:\/|$)/];

function shouldHide(pathname: string) {
  return (
    hiddenPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    hiddenPublicRoutePatterns.some((pattern) => pattern.test(pathname))
  );
}

const itemClassName =
  "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] px-2 py-1 text-xs font-medium text-[var(--muted)] transition-colors duration-150 active:scale-[0.97]";

export function PublicBottomNavigation() {
  const pathname = usePathname();
  const router = useRouter();

  if (shouldHide(pathname)) {
    return null;
  }

  function openSearch() {
    if (pathname === "/") {
      window.dispatchEvent(new Event(publicSearchOpenEvent));
      return;
    }

    router.push("/?buscar=1");
  }

  return (
    <>
      <div className="public-bottom-navigation-spacer h-[calc(4.5rem+env(safe-area-inset-bottom))] shrink-0 sm:hidden" aria-hidden="true" />
      <nav
        className="public-bottom-navigation public-brand-theme fixed inset-x-0 bottom-0 z-[70] border-t border-[var(--border)] bg-[var(--color-card-elevated)] px-2 pb-[calc(0.45rem+env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_-8px_rgb(11_31_54_/_0.12)] backdrop-blur-md sm:hidden"
        aria-label="Navegación pública"
      >
        <div className="mx-auto flex max-w-md items-center gap-1">
          <Link className={cn(itemClassName, pathname === "/" && "bg-[var(--primary-light)] font-semibold text-[var(--primary)]")} href="/">
            <Home className="h-[18px] w-[18px]" />
            Inicio
          </Link>
          <button className={itemClassName} onClick={openSearch} type="button">
            <Search className="h-[18px] w-[18px]" />
            Buscar
          </button>
          <PublicCustomerAccountButton
            buttonClassName={itemClassName}
            buttonContent={
              <>
                <ReceiptText className="h-[18px] w-[18px]" />
                Pedidos
              </>
            }
            initialPanel="orders"
            tone="surface"
          />
          <PublicCustomerAccountButton
            buttonClassName={itemClassName}
            buttonContent={
              <>
                <UserRound className="h-[18px] w-[18px]" />
                Perfil
              </>
            }
            initialPanel="profile"
            tone="surface"
          />
        </div>
      </nav>
    </>
  );
}
