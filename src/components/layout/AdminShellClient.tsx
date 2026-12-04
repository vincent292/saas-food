"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChefHat,
  ClipboardList,
  CreditCard,
  FileBarChart,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquareText,
  RotateCcw,
  Route,
  ScrollText,
  Settings,
  Shield,
  Siren,
  Store,
  Table2,
  Utensils,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState, useSyncExternalStore } from "react";
import { endReadOnlySupportSessionAction, signOutAction } from "@/app/admin/actions";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PanelNotificationBell } from "@/components/notifications/PanelNotificationBell";
import { GlobalOrderSoundAlert } from "@/components/orders/GlobalOrderSoundAlert";
import { Badge } from "@/components/ui/Badge";
import { useLiveOrderCounts } from "@/lib/client/use-live-order-counts";
import { cn } from "@/lib/utils/cn";
import type { Order } from "@/types/order.types";
import type { PanelNotification } from "@/types/notification.types";
import type { ModuleKey, RestaurantStatus } from "@/types/restaurant.types";
import type { ActiveSupportSession } from "@/lib/services/support-impersonation.service";

const sidebarPreferenceEvent = "yopido:sidebar-preference";
function subscribeSidebarPreference(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(sidebarPreferenceEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(sidebarPreferenceEvent, listener);
  };
}
function readSidebarPreference() {
  try {
    return localStorage.getItem("yopido:sidebar-collapsed") === "true";
  } catch {
    return false;
  }
}

type NavItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  moduleKey?: ModuleKey;
};

const restaurantNav: NavItem[] = [
  { label: "Dashboard", href: "dashboard", icon: LayoutDashboard },
  { label: "Pedidos", href: "pedidos", icon: ChefHat, moduleKey: "orders" },
  { label: "Cocina", href: "cocina", icon: ChefHat, moduleKey: "kitchen" },
  { label: "Caja / POS", href: "caja", icon: CreditCard, moduleKey: "cash" },
  { label: "Mesas", href: "mesas", icon: Table2, moduleKey: "table_qr" },
  { label: "Productos", href: "productos", icon: Utensils, moduleKey: "public_menu" },
  { label: "Categorías", href: "categorias", icon: ClipboardList, moduleKey: "public_menu" },
  { label: "Inventario", href: "inventario", icon: Boxes, moduleKey: "inventory" },
  { label: "CRM WhatsApp", href: "whatsapp", icon: MessageSquareText },
  { label: "Soporte", href: "soporte", icon: LifeBuoy },
  { label: "Configuración", href: "configuracion", icon: Settings },
];

const superAdminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: Shield },
  { label: "Restaurantes", href: "/admin/restaurantes", icon: Store },
  { label: "Simulador multi-pedido", href: "/admin/multi-pedidos/simulador", icon: Route },
  { label: "WhatsApp global", href: "/admin/whatsapp", icon: MessageSquareText },
  { label: "QR dinámicos / Baneco", href: "/admin/pagos-qr", icon: CreditCard },
  { label: "Usuarios", href: "/admin/usuarios", icon: Users },
  { label: "Clientes app", href: "/admin/clientes", icon: Users },
  { label: "Mensajes", href: "/admin/mensajes", icon: MessageSquareText },
  { label: "Planes", href: "/admin/planes", icon: WalletCards },
  { label: "Soporte", href: "/admin/soporte", icon: LifeBuoy },
  { label: "Reportes", href: "/admin/reportes", icon: FileBarChart },
  { label: "Incidencias", href: "/admin/incidencias", icon: Siren },
  { label: "Auditoría", href: "/admin/auditoria", icon: ScrollText },
  { label: "Restauración", href: "/admin/restauracion", icon: RotateCcw },
];

const restaurantModuleTitles: Record<string, string> = {
  caja: "Caja / POS",
  categorias: "Categorías",
  cocina: "Cocina",
  configuracion: "Configuración",
  cuenta: "Cuenta",
  dashboard: "Dashboard",
  inventario: "Inventario",
  mesas: "Mesas",
  pedidos: "Pedidos",
  productos: "Productos",
  soporte: "Soporte",
  whatsapp: "CRM WhatsApp",
};

export function AdminShellClient({
  children,
  restaurantId = "",
  restaurantName,
  restaurantStatus,
  canAccessOwnerPanel = false,
  canAccessSuperadmin = false,
  canSwitchBranches = false,
  panelNotifications = [],
  pendingOrderAlerts = [],
  supportSession = null,
  title: titleOverride,
  active: activeOverride,
}: {
  children: ReactNode;
  restaurantId?: string;
  restaurantName?: string;
  restaurantStatus?: RestaurantStatus;
  canAccessOwnerPanel?: boolean;
  canAccessSuperadmin?: boolean;
  canSwitchBranches?: boolean;
  enabledModules?: ModuleKey[];
  panelNotifications?: PanelNotification[];
  pendingOrderAlerts?: Order[];
  supportSession?: ActiveSupportSession | null;
  title?: string;
  active?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState({ fromPathname: "", module: "" });
  const liveOrderCounts = useLiveOrderCounts({
    enabled: Boolean(restaurantId),
    initialOrders: pendingOrderAlerts,
    restaurantId,
  });
  const nav = restaurantId ? restaurantNav : superAdminNav;
  const restaurantModule = restaurantId
    ? pathname.split(`/admin/restaurantes/${restaurantId}/`)[1]?.split("/")[0] || "dashboard"
    : "";
  const active = restaurantId ? restaurantModule : activeOverride ?? pathname;
  const title = restaurantId
    ? restaurantModuleTitles[restaurantModule] ?? restaurantName ?? "Panel administrativo"
    : titleOverride ?? superAdminNav.find((item) => item.href === pathname)?.label ?? "Panel administrativo";
  const statusLabel = restaurantStatus === "active" ? "Activo" : restaurantStatus === "suspended" ? "Suspendido" : restaurantStatus === "inactive" ? "Inactivo" : "";
  const navCount = (href: string) => {
    if (!restaurantId) return 0;
    if (href === "pedidos") return liveOrderCounts.pendingReview + liveOrderCounts.tableActive;
    if (href === "cocina") return liveOrderCounts.kitchenActive;
    if (href === "caja") return liveOrderCounts.operationalTotal;
    if (href === "mesas") return liveOrderCounts.tableActive;
    return 0;
  };

  const collapsed = useSyncExternalStore(subscribeSidebarPreference, readSidebarPreference, () => false);
  function toggleSidebar() {
    try {
      localStorage.setItem("yopido:sidebar-collapsed", String(!collapsed));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(sidebarPreferenceEvent));
  }

  return (
    <div data-sidebar-collapsed={collapsed} className="admin-panel workspace-shell min-h-dvh bg-[var(--color-surface)] text-[var(--color-heading)]">
      {supportSession ? (
        <div className="fixed inset-x-0 top-0 z-[200] flex flex-wrap items-center justify-center gap-3 border-b border-[rgb(217_119_6_/_0.3)] bg-[var(--color-warning-soft)] px-4 py-2 text-center text-xs font-medium text-[var(--color-warning-strong)] shadow-xs">
          <span>
            Soporte: viendo como <strong>{supportSession.targetName}</strong> ({supportSession.targetRole}) · solo lectura hasta{" "}
            {new Intl.DateTimeFormat("es-BO", { timeStyle: "short" }).format(new Date(supportSession.expiresAt))}
          </span>
          <form action={endReadOnlySupportSessionAction}>
            <button className="rounded-md border border-current px-2.5 py-1 text-xs font-semibold transition hover:bg-black/5" type="submit">
              Terminar
            </button>
          </form>
        </div>
      ) : null}
      {restaurantId ? <GlobalOrderSoundAlert key={restaurantId} orders={pendingOrderAlerts} restaurantId={restaurantId} /> : null}

      <div
        className={cn("fixed inset-0 z-40 bg-[var(--color-overlay)] backdrop-blur-[2px] transition-opacity lg:hidden", sidebarOpen ? "block" : "hidden")}
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        id="admin-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(86vw,16.5rem)] flex-col border-r border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-panel)] transition-transform duration-200 lg:translate-x-0 lg:shadow-none",
          sidebarOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible",
        )}
      >
        <div className="flex items-center justify-between gap-2 pb-2">
          <Link
            aria-label="Inicio del restaurante"
            title={restaurantName || "Panel administrativo"}
            className="sidebar-brand flex min-w-0 flex-1 flex-col items-start gap-1.5 rounded-[var(--radius-card)] bg-[var(--primary-dark)] px-3 py-2.5 text-[var(--color-on-primary)] transition hover:bg-[var(--primary)]"
            href={restaurantId ? `/admin/restaurantes/${restaurantId}/dashboard` : "/admin"}
            prefetch={false}
          >
            <span aria-hidden="true" className="sidebar-monogram">
              <BrandLogo compact variant="dark" className="h-9 w-9 rounded-lg" />
            </span>
            <BrandLogo className="h-5 w-auto max-w-[140px]" variant="dark" />
            <span className="max-w-full truncate text-xs font-medium text-white/75">{restaurantName || "Consola general"}</span>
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

        {statusLabel ? (
          <div className="mt-1 flex items-center justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs">
            <span className="font-medium text-[var(--muted)]">Estado</span>
            <Badge dot tone={restaurantStatus === "active" ? "success" : "warning"}>
              {statusLabel}
            </Badge>
          </div>
        ) : null}

        <nav aria-label="Navegación principal" className="admin-scrollbar mt-4 flex-1 space-y-0.5 overflow-y-auto pr-1">
          {nav.map((item) => {
            const href = restaurantId ? `/admin/restaurantes/${restaurantId}/${item.href}` : item.href;
            const pendingModule = pendingNavigation.fromPathname === pathname ? pendingNavigation.module : "";
            const selected = (pendingModule || active) === item.href;
            const count = navCount(item.href);

            return (
              <Link
                aria-label={item.label}
                title={item.label}
                aria-current={active === item.href ? "page" : undefined}
                className={cn(
                  "flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-sm font-medium text-[var(--color-secondary-text)] transition-colors duration-150 hover:bg-[var(--color-hover)] hover:text-[var(--text)]",
                  selected && "bg-[var(--primary-light)] font-semibold text-[var(--primary)]",
                )}
                href={href}
                key={item.href}
                onClick={() => {
                  setPendingNavigation({ fromPathname: pathname, module: item.href });
                  window.setTimeout(() => {
                    setPendingNavigation((current) =>
                      current.fromPathname === pathname && current.module === item.href ? { fromPathname: "", module: "" } : current,
                    );
                  }, 9000);
                  setSidebarOpen(false);
                }}
                onFocus={() => router.prefetch(href)}
                onPointerEnter={() => router.prefetch(href)}
                prefetch={false}
              >
                <item.icon className={cn("h-4 w-4 shrink-0", selected ? "text-[var(--primary)]" : "text-[var(--muted)]")} />
                <span className="truncate">{item.label}</span>
                {count > 0 ? (
                  <span
                    className={cn(
                      "ml-auto inline-flex min-w-5 items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                      selected ? "bg-[var(--primary)] text-[var(--color-on-primary)]" : "bg-[var(--color-neutral-100)] text-[var(--color-secondary-text)]",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3">
          {canAccessOwnerPanel ? (
            <Link
              className="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-secondary-text)] transition hover:bg-[var(--color-hover)] hover:text-[var(--text)]"
              href="/dueno"
              prefetch={false}
            >
              <Store className="h-4 w-4 shrink-0 text-[var(--muted)]" />
              <span className="truncate">Panel de dueño</span>
            </Link>
          ) : null}
          {canSwitchBranches ? (
            <Link
              className="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-secondary-text)] transition hover:bg-[var(--color-hover)] hover:text-[var(--text)]"
              href="/admin"
              prefetch={false}
            >
              <Store className="h-4 w-4 shrink-0 text-[var(--muted)]" />
              <span className="truncate">Sucursales</span>
            </Link>
          ) : null}
          <Link
            className="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-secondary-text)] transition hover:bg-[var(--color-hover)] hover:text-[var(--text)]"
            href="/"
            aria-label="Inicio"
            title="Inicio"
            prefetch={false}
          >
            <Home className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            <span className="truncate">Inicio público</span>
          </Link>
          <form action={signOutAction}>
            <button
              aria-label="Salir"
              title="Salir"
              className="flex min-h-9 w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-sm font-medium text-[var(--color-danger-strong)] transition hover:bg-[var(--color-danger-soft)]"
              type="submit"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="truncate">Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="sidebar-main lg:pl-[16.5rem]">
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--color-card-elevated)] px-4 py-2.5 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <button
              aria-label="Abrir navegación"
              aria-controls="admin-sidebar"
              aria-expanded={sidebarOpen}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] text-[var(--color-body)] transition hover:bg-[var(--color-surface)] lg:hidden"
              onClick={() => setSidebarOpen(true)}
              type="button"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              aria-label={collapsed ? "Expandir navegación" : "Plegar navegación"}
              aria-controls="admin-sidebar"
              aria-expanded={!collapsed}
              className="hidden h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] text-[var(--color-secondary-text)] transition hover:bg-[var(--color-surface)] hover:text-[var(--text)] lg:grid"
              onClick={toggleSidebar}
              type="button"
            >
              {collapsed ? <PanelLeftOpen aria-hidden="true" className="h-4 w-4" /> : <PanelLeftClose aria-hidden="true" className="h-4 w-4" />}
            </button>
            <div className="workspace-page-heading min-w-0 flex-1">
              <p className="text-xs font-medium text-[var(--muted)]">{restaurantName ? restaurantName : "Panel administrativo"}</p>
              <h1 className="truncate text-lg font-semibold tracking-[-0.02em] text-[var(--color-heading)] sm:text-xl">{title}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {restaurantId ? <PanelNotificationBell notifications={panelNotifications} restaurantId={restaurantId} scope={`restaurant:${restaurantId}`} /> : null}
              <Link
                className="hidden min-h-9 shrink-0 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--primary)] px-3.5 text-xs font-medium text-[var(--color-on-primary)] transition hover:bg-[var(--primary-dark)] sm:inline-flex"
                href={
                  canAccessSuperadmin
                    ? "/admin/restaurantes"
                    : canAccessOwnerPanel
                      ? "/dueno"
                      : canSwitchBranches
                        ? "/admin"
                        : restaurantId
                          ? `/admin/restaurantes/${restaurantId}/dashboard`
                          : "/admin"
                }
                prefetch={false}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {canAccessSuperadmin ? "Restaurantes" : canAccessOwnerPanel ? "Panel dueño" : canSwitchBranches ? "Sucursales" : "Mi sucursal"}
              </Link>
            </div>
          </div>
        </header>
        <main className={cn("workspace-content mx-auto px-4 py-5 pb-10 sm:px-6 lg:px-8", active === "whatsapp" ? "max-w-[104rem] lg:py-4" : "max-w-7xl")}>
          {children}
        </main>
      </div>
    </div>
  );
}
