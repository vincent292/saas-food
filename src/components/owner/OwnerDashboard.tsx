import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  CircleDollarSign,
  ClipboardList,
  Lightbulb,
  PackageSearch,
  PieChart,
  Plus,
  ReceiptText,
  Store,
  TrendingUp,
  Users,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import type {
  OwnerDashboardData,
  OwnerProductPerformance,
  OwnerBranchSummary,
  OwnerBranchRevenueShare,
  OwnerDailySales,
} from "@/lib/services/owner-dashboard.service";
import { formatMoney } from "@/lib/utils/money";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

export function OwnerDashboard({ data, email }: { data: OwnerDashboardData; email: string }) {
  const remainingBranches = Math.max(0, data.capacity.limit - data.capacity.used);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-stretch">
        <Card className="overflow-hidden p-0">
          <div className="grid h-full gap-0 md:grid-cols-[1fr_210px]">
            <div className="p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Vista ejecutiva</p>
              <h2 className="mt-1 text-xl font-semibold tracking-[-0.025em] text-[var(--text)] sm:text-2xl">
                Tu negocio separado por sucursal
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-[var(--color-secondary-text)]">
                {email} · Tarifa <span className="font-medium text-[var(--text)]">{data.capacity.planName}</span> ·{" "}
                <span className="tabular-nums">{remainingBranches}</span> cupo{remainingBranches === 1 ? "" : "s"} disponible
                {remainingBranches === 1 ? "" : "s"}
              </p>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Estimado mensual:{" "}
                <strong className="font-semibold tabular-nums text-[var(--text)]">{formatMoney(data.capacity.monthlyTotal)}</strong> (
                {formatMoney(data.capacity.primaryPriceMonthly)} primera sucursal, {formatMoney(data.capacity.additionalPriceMonthly)} cada adicional)
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                {remainingBranches > 0 ? (
                  <Link className={buttonClasses("primary", "w-full sm:w-auto")} href="/dueno/sucursales/nueva">
                    <Plus className="h-4 w-4" />
                    Crear sucursal
                  </Link>
                ) : (
                  <Link className={buttonClasses("primary", "w-full sm:w-auto")} href="/dueno/soporte">
                    <Plus className="h-4 w-4" />
                    Solicitar cupo
                  </Link>
                )}
                <Link className={buttonClasses("secondary", "w-full sm:w-auto")} href="/dueno/sucursales">
                  Ver sucursales
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="flex flex-col justify-between border-t border-[var(--border)] bg-[#0B1F36] p-5 text-white md:border-l md:border-t-0">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C7F000]">Capacidad</p>
                <p className="mt-2 text-3xl font-semibold tabular-nums tracking-[-0.03em]">
                  {data.capacity.used}
                  <span className="text-lg font-normal text-white/55">/{data.capacity.limit}</span>
                </p>
                <p className="mt-0.5 text-xs text-white/70">sucursales activas</p>
              </div>
              <div className="mt-5">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                  <span
                    className="block h-full rounded-full bg-[#C7F000] transition-all"
                    style={{ width: `${Math.min(100, (data.capacity.used / Math.max(1, data.capacity.limit)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--muted)]">Actividad en tiempo real</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums tracking-[-0.03em] text-[var(--text)]">{data.totals.activeOrders}</p>
            </div>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
            <span>Pedidos activos entre todas las sucursales</span>
            <Badge dot tone="success">
              En vivo
            </Badge>
          </div>
        </Card>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <OwnerMetric icon={<Store className="h-4 w-4" />} label="Sucursales" value={String(data.summaries.length)} />
        <OwnerMetric icon={<ClipboardList className="h-4 w-4" />} label="Pedidos 30d" value={String(data.totals.orders30d)} />
        <OwnerMetric icon={<WalletCards className="h-4 w-4" />} label="Cobrado 30d" value={formatMoney(data.totals.revenue30d)} />
        <OwnerMetric icon={<BarChart3 className="h-4 w-4" />} label="Ticket promedio" value={data.totals.averageTicket} />
        <OwnerMetric icon={<Boxes className="h-4 w-4" />} label="Alertas inventario" value={String(data.totals.inventoryAlerts)} />
      </div>

      <ExecutiveInsights data={data} />

      <SectionTitle eyebrow="Analítica" description="Resumen de ventas y productos en los últimos 30 días." title="Rendimiento" />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
        <DailySalesChart items={data.analytics.dailySales} />
        <BranchShareDonut items={data.analytics.branchRevenueShare} totalRevenue={data.totals.revenue30d} />
      </div>

      <BranchRevenueChart items={data.analytics.branchRevenueShare} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ProductPerformanceCard icon={<BarChart3 className="h-4 w-4" />} items={data.performance.topProducts} title="Más vendido" />
        <ProductPerformanceCard icon={<PackageSearch className="h-4 w-4" />} items={data.performance.lowProducts} title="Menor rotación" />
      </div>

      <SectionTitle eyebrow="Sucursales" description="Pedidos, caja, inventario y configuración se mantienen separados por sucursal." title="Operación por sucursal" />

      <div className="grid gap-4 lg:grid-cols-2">
        {data.summaries.map((summary) => (
          <BranchSummaryCard key={summary.membership.restaurant.id} summary={summary} />
        ))}
      </div>
    </div>
  );
}

function ExecutiveInsights({ data }: { data: OwnerDashboardData }) {
  const { executive } = data;

  return (
    <section className="space-y-4">
      <SectionTitle
        eyebrow="Indicadores clave"
        description="Visión ejecutiva consolidada para decidir sin entrar a cada módulo operativo."
        title="Panel 360 del dueño"
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <InsightCard
          detail={`Hoy ${formatMoney(executive.sales.revenueToday)} · 7d ${formatMoney(executive.sales.revenue7d)}`}
          icon={<WalletCards className="h-4 w-4" />}
          label="Ventas cobradas"
          tone={executive.sales.revenueDeltaPercent >= 0 ? "success" : "warning"}
          value={`${executive.sales.revenueDeltaPercent >= 0 ? "+" : ""}${executive.sales.revenueDeltaPercent}%`}
        />
        <InsightCard
          detail={`${executive.orders.cancelled30d} cancelados · ${executive.orders.activeOrders} activos`}
          icon={<ClipboardList className="h-4 w-4" />}
          label="Pedidos 30d"
          tone={executive.orders.cancellationRate >= 10 ? "danger" : "info"}
          value={`${executive.orders.total30d} pedidos`}
        />
        <InsightCard
          detail={data.performance.lowProducts[0] ? `Baja rotación: ${data.performance.lowProducts[0].productName}` : "Sin baja rotación detectada"}
          icon={<PackageSearch className="h-4 w-4" />}
          label="Producto líder"
          value={data.performance.topProducts[0]?.productName ?? "Sin ventas"}
        />
        <InsightCard
          detail={`Costo est. ${formatMoney(executive.profitability.estimatedCost30d)} · margen ${executive.profitability.estimatedMarginPercent}%`}
          icon={<CircleDollarSign className="h-4 w-4" />}
          label="Rentabilidad"
          tone={executive.profitability.unconfiguredProductSales ? "warning" : "success"}
          value={formatMoney(executive.profitability.estimatedGrossProfit30d)}
        />
        <InsightCard
          detail={`${executive.inventory.expiringLots} lotes vencen pronto`}
          icon={<Boxes className="h-4 w-4" />}
          label="Inventario"
          tone={executive.inventory.lowStockItems || executive.inventory.expiringLots ? "warning" : "success"}
          value={`${executive.inventory.lowStockItems} bajo stock`}
        />
        <InsightCard
          detail={`Revisar: ${executive.branches.attentionBranchName}`}
          icon={<Store className="h-4 w-4" />}
          label="Mejor sucursal"
          value={executive.branches.bestBranchName}
        />
        <InsightCard
          detail={`Recurrentes ${executive.customers.repeatCustomers30d} · top ${executive.customers.topCustomerName}`}
          icon={<Users className="h-4 w-4" />}
          label="Clientes"
          value={`${executive.customers.uniqueCustomers30d} clientes`}
        />
        <InsightCard
          detail={executive.alerts[0]?.detail ?? "Sin alertas críticas"}
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Alertas"
          tone={executive.alerts.some((alert) => alert.tone === "danger") ? "danger" : executive.alerts.length ? "warning" : "success"}
          value={`${executive.alerts.length} avisos`}
        />
        <InsightCard
          detail={`${executive.cash.branchesWithoutRecentClose} sucursales sin cierre reciente`}
          icon={<ReceiptText className="h-4 w-4" />}
          label="Turnos de caja"
          tone={executive.cash.openSessions ? "info" : "success"}
          value={`${executive.cash.openSessions} abiertas`}
        />
        <InsightCard
          detail={executive.recommendations[0]?.detail ?? "Aún sin datos suficientes"}
          icon={<Lightbulb className="h-4 w-4" />}
          label="Recomendaciones"
          tone="info"
          value={`${executive.recommendations.length} ideas`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <ChannelBreakdown items={executive.orders.channels} />
        <NoticeBoard alerts={executive.alerts} recommendations={executive.recommendations} />
      </div>
    </section>
  );
}

function InsightCard({
  detail,
  icon,
  label,
  tone = "info",
  value,
}: {
  detail: string;
  icon: ReactNode;
  label: string;
  tone?: "success" | "warning" | "danger" | "info";
  value: string;
}) {
  const toneClass =
    tone === "success"
      ? "bg-[var(--color-success-soft)] text-[var(--color-success-strong)]"
      : tone === "warning"
        ? "bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]"
        : tone === "danger"
          ? "bg-[var(--color-danger-soft)] text-[var(--color-danger-strong)]"
          : "bg-[var(--primary-light)] text-[var(--primary)]";

  return (
    <Card className="min-w-0 p-4">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--muted)]">{label}</p>
          <p className="mt-1.5 truncate text-base font-semibold tabular-nums text-[var(--text)]">{value}</p>
        </div>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[var(--radius-control)] ${toneClass}`}>{icon}</span>
      </div>
      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--color-secondary-text)]">{detail}</p>
    </Card>
  );
}

function ChannelBreakdown({ items }: { items: OwnerDashboardData["executive"]["orders"]["channels"] }) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          <BarChart3 className="h-4 w-4" />
        </span>
        <div>
          <p className="text-base font-semibold text-[var(--text)]">Canales de pedido</p>
          <p className="text-xs text-[var(--muted)]">Delivery, mesa, recojo y caja/POS.</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3.5">
        {items.length ? (
          items.map((item) => (
            <div className="grid gap-1.5" key={item.label}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-[var(--text)]">{item.label}</span>
                <span className="font-semibold tabular-nums text-[var(--primary)]">
                  {item.percentage}% · {item.count}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--color-surface)]">
                <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${Math.max(4, item.percentage)}%` }} />
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-[var(--radius-control)] bg-[var(--color-surface)] p-4 text-sm text-[var(--muted)]">
            Todavía no hay pedidos por canal.
          </p>
        )}
      </div>
    </Card>
  );
}

function NoticeBoard({
  alerts,
  recommendations,
}: {
  alerts: OwnerDashboardData["executive"]["alerts"];
  recommendations: OwnerDashboardData["executive"]["recommendations"];
}) {
  return (
    <Card>
      <div className="grid gap-5 md:grid-cols-2">
        <NoticeColumn icon={<AlertTriangle className="h-4 w-4" />} items={alerts} title="Alertas inteligentes" />
        <NoticeColumn icon={<Lightbulb className="h-4 w-4" />} items={recommendations} title="Recomendaciones" />
      </div>
    </Card>
  );
}

function NoticeColumn({ icon, items, title }: { icon: ReactNode; items: OwnerDashboardData["executive"]["alerts"]; title: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className="text-[var(--primary)]">{icon}</span>
        <p className="text-sm font-semibold text-[var(--text)]">{title}</p>
      </div>
      <div className="mt-3 grid gap-2">
        {items.length ? (
          items.slice(0, 4).map((item) => (
            <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-3" key={`${title}-${item.title}`}>
              <p className="text-xs font-semibold text-[var(--text)]">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-secondary-text)]">{item.detail}</p>
            </div>
          ))
        ) : (
          <p className="rounded-[var(--radius-control)] bg-[var(--color-surface)] p-3 text-xs text-[var(--muted)]">Sin avisos por ahora.</p>
        )}
      </div>
    </div>
  );
}

function DailySalesChart({ items }: { items: OwnerDailySales[] }) {
  const maxRevenue = Math.max(1, ...items.map((item) => item.revenue));
  const bestDay = [...items].sort((left, right) => right.revenue - left.revenue)[0];

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Tendencia semanal</p>
          <h3 className="mt-0.5 text-base font-semibold text-[var(--text)]">Cobros últimos 7 días</h3>
          <p className="mt-0.5 text-xs text-[var(--muted)]">Ingresos efectivamente pagados entre todas las sucursales.</p>
        </div>
        <Badge tone="lime">Mejor día: {bestDay?.label ?? "Sin datos"}</Badge>
      </div>

      <div className="mt-5 flex h-52 items-end gap-2.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] px-4 pb-3 pt-6 sm:gap-4">
        {items.map((item) => {
          const height = Math.max(6, Math.round((item.revenue / maxRevenue) * 100));
          const isBest = bestDay && item.date === bestDay.date && item.revenue > 0;

          return (
            <div className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2" key={item.date}>
              <div className="flex h-36 w-full max-w-10 items-end rounded-md bg-[var(--surface)] p-0.5 ring-1 ring-[var(--border)]">
                <div
                  className={isBest ? "w-full rounded-[4px] bg-[#12355B] ring-2 ring-[#C7F000]/70" : "w-full rounded-[4px] bg-[var(--primary)]/80"}
                  style={{ height: `${height}%` }}
                  title={`${item.label}: ${formatMoney(item.revenue)} (${item.orders} pedidos)`}
                />
              </div>
              <span className="truncate text-xs font-medium text-[var(--muted)]">{item.label}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function BranchShareDonut({ items, totalRevenue }: { items: OwnerBranchRevenueShare[]; totalRevenue: number }) {
  const colors = ["#12355B", "#2563EB", "#059669", "#D97706", "#6366F1", "#64748B"];
  let cursor = 0;
  const gradient =
    totalRevenue > 0 && items.length
      ? items
          .map((item, index) => {
            const start = cursor;
            const size = (item.revenue / totalRevenue) * 100;
            cursor += size;
            return `${colors[index % colors.length]} ${start}% ${cursor}%`;
          })
          .join(", ")
      : "#e2e8f0 0% 100%";

  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          <PieChart className="h-4 w-4" />
        </span>
        <div>
          <p className="text-base font-semibold text-[var(--text)]">Participación por sucursal</p>
          <p className="text-xs text-[var(--muted)]">Peso en ingresos por punto de venta.</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-[164px_1fr] sm:items-center">
        <div className="relative mx-auto h-40 w-40 rounded-full" style={{ background: `conic-gradient(${gradient})` }}>
          <div className="absolute inset-5 grid place-items-center rounded-full bg-[var(--surface)] text-center">
            <span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">Total</span>
              <span className="block text-sm font-semibold tabular-nums text-[var(--text)]">{formatMoney(totalRevenue)}</span>
            </span>
          </div>
        </div>
        <div className="grid gap-1.5">
          {items.length ? (
            items.slice(0, 6).map((item, index) => (
              <div className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] px-3 py-2" key={item.branchName}>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
                  <span className="truncate text-xs font-medium text-[var(--text)]">{item.branchName}</span>
                </span>
                <span className="text-xs font-semibold tabular-nums text-[var(--primary)]">{item.percentage}%</span>
              </div>
            ))
          ) : (
            <p className="rounded-[var(--radius-control)] bg-[var(--color-surface)] p-4 text-xs text-[var(--muted)]">
              Sin ventas para comparar todavía.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

function BranchRevenueChart({ items }: { items: OwnerBranchRevenueShare[] }) {
  const maxRevenue = Math.max(1, ...items.map((item) => item.revenue));

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Comparativa</p>
          <h3 className="mt-0.5 text-base font-semibold text-[var(--text)]">Cobros por sucursal</h3>
          <p className="mt-0.5 text-xs text-[var(--muted)]">Detecta qué sucursal impulsa más ingresos y cuál requiere atención.</p>
        </div>
        <Badge tone="neutral">
          {items.length} sucursal{items.length === 1 ? "" : "es"}
        </Badge>
      </div>

      <div className="mt-5 grid gap-3">
        {items.length ? (
          items.map((item, index) => (
            <div className="grid gap-2 sm:grid-cols-[180px_minmax(0,1fr)_110px] sm:items-center" key={item.branchName}>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--text)]">
                  {index + 1}. {item.branchName}
                </p>
                <p className="text-xs tabular-nums text-[var(--muted)]">{item.orders} pedidos</p>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[var(--color-surface)]">
                <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${Math.max(4, (item.revenue / maxRevenue) * 100)}%` }} />
              </div>
              <p className="text-sm font-semibold tabular-nums text-[var(--text)] sm:text-right">{formatMoney(item.revenue)}</p>
            </div>
          ))
        ) : (
          <p className="rounded-[var(--radius-control)] bg-[var(--color-surface)] p-4 text-sm text-[var(--muted)]">
            Todavía no hay ventas registradas.
          </p>
        )}
      </div>
    </Card>
  );
}

export function BranchSummaryCard({ summary }: { summary: OwnerBranchSummary }) {
  const { restaurant } = summary.membership;

  return (
    <Card className="flex h-full flex-col gap-4" interactive>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-[var(--text)]">{restaurant.name}</p>
          <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
            {publicRestaurantPath(restaurant.slug)}
            {restaurant.city ? ` · ${restaurant.city}` : ""}
          </p>
          <Badge className="mt-2.5" dot tone={summary.openCashSession ? "success" : "neutral"}>
            {summary.openCashSession ? "Caja abierta" : summary.lastClosedCashAt ? "Caja cerrada" : "Sin cierre"}
          </Badge>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--primary)] text-[#C7F000]">
          <Building2 className="h-4 w-4" />
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <MiniMetric label="Cobrado 30d" value={formatMoney(summary.revenue30d)} />
        <MiniMetric label="Pedidos hoy" value={String(summary.ordersToday)} />
        <MiniMetric label="Activos" value={String(summary.activeOrders)} />
        <MiniMetric label="Bajo stock" tone={summary.lowStockItems ? "warning" : "default"} value={String(summary.lowStockItems)} />
        <MiniMetric label="Vence pronto" tone={summary.expiringLots ? "warning" : "default"} value={String(summary.expiringLots)} />
      </div>

      <div className="mt-auto flex flex-col gap-2 border-t border-[var(--border)] pt-3.5 sm:flex-row">
        <Link className={buttonClasses("primary", "flex-1", "sm")} href={`/admin/restaurantes/${restaurant.id}/dashboard`}>
          Operar
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Link className={buttonClasses("secondary", "flex-1", "sm")} href={`/admin/restaurantes/${restaurant.id}/pedidos`}>
          Pedidos
        </Link>
        <Link className={buttonClasses("secondary", "flex-1", "sm")} href={`/admin/restaurantes/${restaurant.id}/inventario`}>
          Inventario
        </Link>
      </div>
    </Card>
  );
}

export function ProductPerformanceCard({ icon, items, title }: { icon: ReactNode; items: OwnerProductPerformance[]; title: string }) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          {icon}
        </span>
        <div>
          <p className="text-base font-semibold text-[var(--text)]">{title}</p>
          <p className="text-xs text-[var(--muted)]">Productos vendidos por sucursal</p>
        </div>
      </div>
      <div className="mt-4 divide-y divide-[var(--border)]">
        {items.length ? (
          items.map((item, index) => (
            <div className="grid gap-2 py-2.5 sm:grid-cols-[auto_1fr_auto] sm:items-center" key={`${item.branchName}-${item.productName}`}>
              <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--primary-light)] text-xs font-semibold tabular-nums text-[var(--primary)]">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--text)]">{item.productName}</p>
                <p className="truncate text-xs text-[var(--muted)]">{item.branchName}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs font-semibold tabular-nums text-[var(--text)]">{item.quantity} vendidos</p>
                <p className="text-xs tabular-nums text-[var(--muted)]">{formatMoney(item.revenue)}</p>
              </div>
            </div>
          ))
        ) : (
          <p className="py-4 text-sm text-[var(--muted)]">Todavía no hay ventas suficientes para mostrar este reporte.</p>
        )}
      </div>
    </Card>
  );
}

function OwnerMetric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--muted)]">{label}</p>
          <p className="mt-1.5 truncate text-xl font-semibold tabular-nums tracking-[-0.025em] text-[var(--text)]">{value}</p>
        </div>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
          {icon}
        </span>
      </div>
    </Card>
  );
}

function MiniMetric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "warning" }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] px-3 py-2">
      <p className="text-[11px] font-medium text-[var(--muted)]">{label}</p>
      <p
        className={
          tone === "warning"
            ? "mt-0.5 text-sm font-semibold tabular-nums text-[var(--color-warning-strong)]"
            : "mt-0.5 text-sm font-semibold tabular-nums text-[var(--text)]"
        }
      >
        {value}
      </p>
    </div>
  );
}
