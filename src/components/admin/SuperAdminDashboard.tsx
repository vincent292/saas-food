import Link from "next/link";
import { AlertTriangle, Building2, ClipboardList, Flame, LifeBuoy, LockKeyhole, ShieldCheck, TrendingUp, Utensils, WalletCards } from "lucide-react";
import { GoogleAccountLinkCard } from "@/components/auth/GoogleAccountLinkCard";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { StatCard } from "@/components/ui/StatCard";
import { authService } from "@/lib/services/auth.service";
import { publicDirectoryService } from "@/lib/services/public-directory.service";
import { superadminService } from "@/lib/services/superadmin.service";
import { formatShortDate, formatShortTime } from "@/lib/utils/dates";
import { formatMoney } from "@/lib/utils/money";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

export async function SuperAdminDashboard() {
  const [summary, profile, directory, operations] = await Promise.all([
    superadminService.getDashboardSummary(),
    authService.getCurrentProfile(),
    publicDirectoryService.getDirectory(),
    superadminService.listRestaurantOperations(),
  ]);
  const presenceWatchlist = [...operations]
    .filter((restaurant) => restaurant.publicPresenceStatus !== "ready")
    .sort((left, right) => left.publicPresenceScore - right.publicPresenceScore)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--muted)]">Sesión administrativa</p>
          <p className="mt-0.5 truncate text-lg font-semibold text-[var(--text)]">{profile?.email ?? "Sin sesión activa"}</p>
        </div>
        <Badge dot tone={profile?.globalRole === "superadmin" ? "success" : "danger"}>
          {profile?.globalRole === "superadmin" ? "Superadmin" : "Sin rol superadmin"}
        </Badge>
      </Card>

      <GoogleAccountLinkCard />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Building2 className="h-4 w-4" />} label="Restaurantes" value={String(summary.restaurantCount)} detail={`${summary.activeRestaurantCount} activos`} />
        <StatCard icon={<WalletCards className="h-4 w-4" />} label="Ventas de hoy" value={formatMoney(summary.todayRevenue)} detail={`${summary.todayOrders} pedidos`} />
        <StatCard icon={<LifeBuoy className="h-4 w-4" />} label="Soporte abierto" value={String(summary.openSupportTickets)} detail={`${summary.urgentTickets.length} urgentes`} />
        <StatCard icon={<AlertTriangle className="h-4 w-4" />} label="Incidencias" value={String(summary.openIncidents)} detail="Activas en plataforma" />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] bg-[var(--color-success-soft)] text-[var(--color-success-strong)]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-[var(--muted)]">Suspendidos</p>
              <p className="text-xl font-semibold tabular-nums text-[var(--text)]">{summary.suspendedRestaurantCount}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]">
              <ClipboardList className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-[var(--muted)]">Archivados</p>
              <p className="text-xl font-semibold tabular-nums text-[var(--text)]">{summary.archivedRestaurantCount}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] bg-[var(--primary-light)] text-[var(--primary)]">
              <LockKeyhole className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-[var(--muted)]">Sesiones activas</p>
              <p className="text-xl font-semibold tabular-nums text-[var(--text)]">{summary.activeAccessSessions}</p>
            </div>
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <SectionTitle
          eyebrow="Calidad de tienda"
          action={<Link className={buttonClasses("secondary", undefined, "sm")} href="/admin/restaurantes">Ver todos</Link>}
          description="Semáforo de tiendas públicas: identidad, catálogo, contacto y ubicación antes de vender."
          title="Presencia pública"
        />
        <DataTable
          emptyMessage="Todas las tiendas activas tienen presencia pública lista."
          headers={["Restaurante", "Identidad", "Catálogo", "Ubicación", "Estado", "Acción"]}
          rows={presenceWatchlist.map((restaurant) => [
            <div key={`${restaurant.id}-presence-name`}>
              <p className="font-semibold text-[var(--text)]">{restaurant.name}</p>
              <p className="text-xs text-[var(--muted)]">{publicRestaurantPath(restaurant.slug)}</p>
            </div>,
            <PresenceCell key={`${restaurant.id}-identity`} items={[restaurant.hasLogo ? "Logo" : "Sin logo", restaurant.hasBanner ? "Banner" : "Sin banner"]} ok={restaurant.hasLogo && restaurant.hasBanner} />,
            <PresenceCell key={`${restaurant.id}-catalog`} items={[`${restaurant.productCount} productos`, `${restaurant.categoryCount} categorías`]} ok={restaurant.productCount > 0 && restaurant.categoryCount > 0} />,
            <PresenceCell key={`${restaurant.id}-maps`} items={[restaurant.hasAddress ? "Dirección" : "Sin dirección", restaurant.hasMapsLocation ? "Maps listo" : "Google Maps pendiente"]} ok={restaurant.hasAddress && restaurant.hasMapsLocation} />,
            <PresenceStatus key={`${restaurant.id}-status`} score={restaurant.publicPresenceScore} status={restaurant.publicPresenceStatus} />,
            <Link className={buttonClasses("secondary", undefined, "sm")} href={`/admin/restaurantes/${restaurant.id}/configuracion`} key={`${restaurant.id}-action`}>
              Revisar
            </Link>,
          ])}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <SectionTitle title="Más visitados" description="Visitas públicas de los últimos 7 días." />
          <div className="mt-3 divide-y divide-[var(--border)]">
            {directory.mostVisited.slice(0, 5).map((item, index) => (
              <AdminRankRow href={`/admin/restaurantes/${item.restaurant.id}`} key={item.restaurant.id} label={item.restaurant.name} metric={`${item.visits7d} visitas`} rank={index + 1} />
            ))}
          </div>
        </Card>
        <Card>
          <SectionTitle title="Más pedidos" description="Restaurantes por pedidos de los últimos 30 días." />
          <div className="mt-3 divide-y divide-[var(--border)]">
            {directory.mostOrderedRestaurants.slice(0, 5).map((item, index) => (
              <AdminRankRow href={`/admin/restaurantes/${item.restaurant.id}`} key={item.restaurant.id} label={item.restaurant.name} metric={`${item.orders30d} pedidos`} rank={index + 1} />
            ))}
          </div>
        </Card>
        <Card>
          <SectionTitle title="Platos top" description="Productos con más pedidos acumulados." />
          <div className="mt-3 divide-y divide-[var(--border)]">
            {directory.mostOrderedDishes.slice(0, 5).map((item, index) => (
              <AdminRankRow href={publicRestaurantPath(item.restaurantSlug)} key={item.id} label={item.name} metric={`${item.orderCount} pedidos · ${item.restaurantName}`} rank={index + 1} />
            ))}
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <SectionTitle
          eyebrow="Actividad"
          action={<Link className={buttonClasses("secondary", undefined, "sm")} href="/admin/reportes">Ver reportes</Link>}
          description="Ranking por actividad de los últimos 30 días."
          title="Restaurantes con más uso"
        />
        <DataTable
          emptyMessage="Todavía no hay actividad registrada."
          headers={["Restaurante", "Pedidos 30d", "Ventas 30d", "Último pedido", "Acción"]}
          rows={summary.topRestaurants.map((restaurant) => [
            <div key={`${restaurant.id}-name`}>
              <p className="font-semibold text-[var(--text)]">{restaurant.name}</p>
              <p className="text-xs text-[var(--muted)]">{publicRestaurantPath(restaurant.slug)}</p>
            </div>,
            restaurant.orders30d,
            formatMoney(restaurant.revenue30d),
            restaurant.lastOrderAt ? `${formatShortDate(restaurant.lastOrderAt)} ${formatShortTime(restaurant.lastOrderAt)}` : "Sin pedidos",
            <Link className={buttonClasses("secondary", undefined, "sm")} href={`/admin/restaurantes/${restaurant.id}`} key={restaurant.id}>
              Ver ficha
            </Link>,
          ])}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-3">
          <SectionTitle title="Tickets urgentes" />
          <DataTable
            emptyMessage="Sin tickets urgentes abiertos."
            headers={["Ticket", "Restaurante", "Estado"]}
            rows={summary.urgentTickets.map((ticket) => [ticket.title, ticket.restaurantName, ticket.status])}
          />
        </section>

        <section className="space-y-3">
          <SectionTitle title="Incidencias activas" />
          <DataTable
            emptyMessage="Sin incidencias activas."
            headers={["Incidencia", "Área", "Severidad"]}
            rows={summary.activeIncidents.map((incident) => [incident.title, incident.impactArea, incident.severity])}
          />
        </section>
      </div>
    </div>
  );
}

function PresenceCell({ items, ok }: { items: string[]; ok: boolean }) {
  return (
    <div className="space-y-0.5">
      {items.map((item) => (
        <p className={ok ? "text-xs font-medium text-[var(--color-success-strong)]" : "text-xs font-medium text-[var(--color-warning-strong)]"} key={item}>
          {item}
        </p>
      ))}
    </div>
  );
}

function PresenceStatus({ score, status }: { score: number; status: "ready" | "warning" | "critical" }) {
  const tone = status === "ready" ? "success" : status === "critical" ? "danger" : "warning";
  return <Badge tone={tone}>{score}% listo</Badge>;
}

function AdminRankRow({ rank, label, metric, href }: { rank: number; label: string; metric: string; href: string }) {
  return (
    <Link className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-1.5 py-2.5 transition hover:bg-[var(--color-surface)]" href={href}>
      <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--primary-light)] text-xs font-semibold tabular-nums text-[var(--primary)]">{rank}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-[var(--text)]">{label}</span>
        <span className="block truncate text-xs text-[var(--muted)]">{metric}</span>
      </span>
      {rank === 1 ? (
        <TrendingUp className="h-4 w-4 text-[var(--color-success-strong)]" />
      ) : rank === 2 ? (
        <Flame className="h-4 w-4 text-[var(--color-warning)]" />
      ) : (
        <Utensils className="h-4 w-4 text-[var(--muted)]" />
      )}
    </Link>
  );
}
