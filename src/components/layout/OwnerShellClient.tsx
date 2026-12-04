"use client";

import Link from "next/link";
import {
  BarChart3,
  Bike,
  Boxes,
  Building2,
  ClipboardX,
  ClipboardList,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Settings,
  Store,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { signOutAction } from "@/app/admin/actions";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PanelNotificationBell } from "@/components/notifications/PanelNotificationBell";
import { RestaurantRealtimeRefresh } from "@/components/realtime/RestaurantRealtimeRefresh";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils/cn";
import type { PanelNotification } from "@/types/notification.types";

type OwnerNavItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
};

const ownerNav: OwnerNavItem[] = [
  { label: "Resumen", href: "/dueno", icon: LayoutDashboard },
  { label: "Sucursales", href: "/dueno/sucursales", icon: Store },
  { label: "Ventas y pedidos", href: "/dueno/reportes", icon: BarChart3 },
  { label: "Anulaciones", href: "/dueno/anulaciones", icon: ClipboardX },
  { label: "Inventario general", href: "/dueno/inventario", icon: Boxes },
  { label: "Equipo", href: "/dueno/responsables", icon: Users },
  { label: "Riders", href: "/dueno/riders", icon: Bike },
  { label: "Tarifa", href: "/dueno/plan", icon: WalletCards },
  { label: "Soporte", href: "/dueno/soporte", icon: LifeBuoy },
  { label: "Cuenta", href: "/dueno/cuenta", icon: Settings },
];

const profileCompletionAllowedRoutes = new Set(["/dueno/cuenta", "/dueno/plan", "/dueno/soporte"]);

export function OwnerShellClient({
  active,
  branchCount,
  children,
  ownerEmail,
  ownerName,
  panelNotifications = [],
  ownerProfileComplete,
  firstRestaurantId,
  title,
}: {
  active: string;
  branchCount: number;
  children: ReactNode;
  ownerEmail: string;
  ownerName: string;
  panelNotifications?: PanelNotification[];
  ownerProfileComplete: boolean;
  firstRestaurantId?: string;
  title: string;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="workspace-shell owner-panel min-h-dvh bg-[var(--color-surface)] text-[var(--color-heading)]">
      <RestaurantRealtimeRefresh scope="owner" />
      <div
        className={cn("fixed inset-0 z-40 bg-[var(--color-overlay)] backdrop-blur-[2px] lg:hidden", sidebarOpen ? "block" : "hidden")}
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        id="owner-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(86vw,16.5rem)] flex-col border-r border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-panel)] transition-transform duration-200 lg:translate-x-0 lg:shadow-none",
          sidebarOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible",
        )}
      >
        <div className="flex items-center justify-between gap-2 pb-2">
          <Link
            className="flex min-w-0 flex-1 flex-col items-start gap-1.5 rounded-[var(--radius-card)] bg-[var(--primary-dark)] px-3 py-2.5 text-[var(--color-on-primary)] transition hover:bg-[var(--primary)]"
            href="/dueno"
            prefetch={false}
          >
            <BrandLogo className="h-5 w-auto max-w-[140px]" variant="dark" />
            <span className="max-w-full truncate text-xs font-medium text-white/75">{ownerName || ownerEmail}</span>
          </Link>
          <button
            aria-label="Cerrar navegación"
            className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] text-[var(--color-body)] lg:hidden"
            onClick={() => setSidebarOpen(false)}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--muted)]">Cuenta de dueño</p>
            {!ownerProfileComplete ? <Badge tone="warning">Pendiente</Badge> : null}
          </div>
          <p className="mt-0.5 truncate text-xs font-semibold text-[var(--text)]">{ownerEmail}</p>
        </div>

        <nav aria-label="Navegación del dueño" className="admin-scrollbar mt-4 flex-1 space-y-0.5 overflow-y-auto pr-1">
          {ownerNav.map((item) => {
            const selected = active === item.href;
            const locked = !ownerProfileComplete && !profileCompletionAllowedRoutes.has(item.href);

            return (
              <Link
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-sm font-medium text-[var(--color-secondary-text)] transition-colors duration-150 hover:bg-[var(--color-hover)] hover:text-[var(--text)]",
                  selected && "bg-[var(--primary-light)] font-semibold text-[var(--primary)]",
                  locked && "opacity-50",
                )}
                href={locked ? "/dueno/cuenta?required=1" : item.href}
                key={item.href}
                onClick={() => setSidebarOpen(false)}
                prefetch={false}
              >
                <item.icon className={cn("h-4 w-4 shrink-0", selected ? "text-[var(--primary)]" : "text-[var(--muted)]")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3">
          {firstRestaurantId && ownerProfileComplete ? (
            <Link
              className="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-secondary-text)] transition hover:bg-[var(--color-hover)] hover:text-[var(--text)]"
              href={`/admin/restaurantes/${firstRestaurantId}/dashboard`}
              prefetch={false}
            >
              <Building2 className="h-4 w-4 shrink-0 text-[var(--muted)]" />
              <span className="truncate">Entrar a sucursal</span>
            </Link>
          ) : null}
          <Link
            className="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-secondary-text)] transition hover:bg-[var(--color-hover)] hover:text-[var(--text)]"
            href="/"
            prefetch={false}
          >
            <Home className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            <span className="truncate">Inicio público</span>
          </Link>
          <form action={signOutAction}>
            <button
              className="flex min-h-9 w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-danger-strong)] transition hover:bg-[var(--color-danger-soft)]"
              type="submit"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="truncate">Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-[16.5rem]">
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--color-card-elevated)] px-4 py-2.5 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <button
              aria-label="Abrir navegación"
              aria-controls="owner-sidebar"
              aria-expanded={sidebarOpen}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] text-[var(--color-body)] transition hover:bg-[var(--color-surface)] lg:hidden"
              onClick={() => setSidebarOpen(true)}
              type="button"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="workspace-page-heading min-w-0 flex-1">
              <p className="text-xs font-medium text-[var(--muted)]">Panel de dueño</p>
              <h1 className="truncate text-lg font-semibold tracking-[-0.02em] text-[var(--color-heading)] sm:text-xl">{title}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <PanelNotificationBell notifications={panelNotifications} scope="owner" />
              {!ownerProfileComplete ? <Badge tone="warning">Cuenta pendiente</Badge> : null}
              <Badge className="hidden sm:inline-flex" tone="neutral">
                {branchCount} sucursal{branchCount === 1 ? "" : "es"}
              </Badge>
              {firstRestaurantId && ownerProfileComplete ? (
                <Link
                  className="hidden min-h-9 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--primary)] px-3.5 text-xs font-medium text-[var(--color-on-primary)] transition hover:bg-[var(--primary-dark)] sm:inline-flex"
                  href={`/admin/restaurantes/${firstRestaurantId}/dashboard`}
                  prefetch={false}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Operar
                </Link>
              ) : null}
            </div>
          </div>
        </header>
        <main className="workspace-content mx-auto max-w-7xl px-4 py-5 pb-10 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
