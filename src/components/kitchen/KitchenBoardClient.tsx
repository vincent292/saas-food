"use client";

import { AlertTriangle, CheckCircle2, Clock, History, LoaderCircle, Maximize2, Minimize2, RefreshCw, Truck, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  READY_PICKUP_WARNING_MINUTES,
  elapsedLabel,
  groupKitchenOrderItems,
  groupReceiptLinksFromNotes,
  kitchenDueDate,
  kitchenStartDate,
  minutesSince,
  minutesUntil,
} from "@/components/orders/orderPresentation";
import { NewOrderSoundAlert } from "@/components/orders/NewOrderSoundAlert";
import { getOrderAlertAudio, readOrderAlertSoundEnabled, writeOrderAlertSoundEnabled } from "@/lib/client/order-notification-sound";
import { ReceiptViewerButton } from "@/components/payments/ReceiptViewerButton";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { useLiveOrders } from "@/lib/client/use-live-orders";
import { cn } from "@/lib/utils/cn";
import type { Order, OrderStatus } from "@/types/order.types";
import type { Restaurant } from "@/types/restaurant.types";

const kitchenAlertStatuses: OrderStatus[] = ["accepted", "preparing"];

type KitchenView = "operacion" | "historial";

function KitchenReceiptControls({ order }: { order: Order }) {
  const groupReceipts = groupReceiptLinksFromNotes(order.notes);

  if (!order.paymentReceiptUrl && !groupReceipts.length) {
    return null;
  }

  return (
    <div className="mt-2 grid gap-2">
      {order.paymentReceiptUrl ? <ReceiptViewerButton label="Comprobante final" receiptLabel={`Comprobante final ${order.orderNumber}`} url={order.paymentReceiptUrl} /> : null}
      {groupReceipts.map((receipt) => (
        <ReceiptViewerButton key={`${receipt.label}-${receipt.url}`} label={receipt.label} receiptLabel={`Comprobante de ${receipt.label}`} subtitle={order.orderNumber} url={receipt.url} />
      ))}
    </div>
  );
}

export function KitchenBoardClient({
  restaurant,
  orders,
}: {
  restaurant: Restaurant;
  orders: Order[];
}) {
  const [activeView, setActiveView] = useState<KitchenView>("operacion");
  const [now, setNow] = useState(() => new Date());
  const [focusMode, setFocusMode] = useState(false);
  const { orders: liveOrders, extendPreparationTime, extendingOrderIds, statusError, updateStatus, pendingOrderIds } = useLiveOrders({
    initialOrders: orders,
    restaurantId: restaurant.id,
    restaurantSlug: restaurant.slug,
    scope: "kitchen",
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const groups = useMemo(() => {
    const activeOrders = liveOrders.filter((order) => order.status === "accepted" || order.status === "preparing");
    const sortByDueTime = (left: Order, right: Order) => kitchenDueDate(left).getTime() - kitchenDueDate(right).getTime();
    const sortByReadyTime = (left: Order, right: Order) => new Date(left.readyAt ?? kitchenStartDate(left)).getTime() - new Date(right.readyAt ?? kitchenStartDate(right)).getTime();
    return {
      cocina: activeOrders.filter((order) => minutesUntil(kitchenDueDate(order), now) > 0).sort(sortByDueTime),
      vencidos: activeOrders.filter((order) => minutesUntil(kitchenDueDate(order), now) <= 0).sort(sortByDueTime),
      despacho: liveOrders.filter((order) => order.status === "ready").sort(sortByReadyTime),
      historial: liveOrders.filter((order) => order.status === "delivered").slice(0, 40),
    };
  }, [liveOrders, now]);

  const activeOrdersCount = groups.cocina.length + groups.vencidos.length + groups.despacho.length;

  return (
    <main className={cn("workspace-shell ui-operations min-h-screen bg-[var(--background)] px-4 sm:px-6 lg:px-8", focusMode ? "py-3" : "py-6")}>
      <div className={cn("mx-auto space-y-6", focusMode ? "max-w-none" : "max-w-7xl")}>
        <section className={cn("flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between", focusMode && "hidden")}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Cocina · KDS</p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--text)]">{restaurant.name}</h1>
            <p className="mt-1 max-w-3xl text-sm text-[var(--muted)]">Recibe pedidos con sonido y amplía el tiempo si necesitas más preparación. Caja o despacho marcan listo y entregado.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!focusMode ? <KitchenSoundControl restaurantId={restaurant.id} /> : null}
            <button
              className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--primary)] px-3.5 text-xs font-medium text-[var(--color-on-primary)] transition hover:bg-[var(--primary-dark)]"
              onClick={() => {
                setActiveView("operacion");
                setFocusMode(true);
              }}
              type="button"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Pantalla grande
            </button>
            <div className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--color-secondary-text)]">
              <RefreshCw className="h-3.5 w-3.5 text-[var(--color-success)]" />
              En vivo
            </div>
          </div>
        </section>

        {focusMode ? (
          <section className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-card)]">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Cocina en pantalla grande</p>
              <p className="truncate text-base font-semibold text-[var(--text)]">{restaurant.name}</p>
            </div>
            <KitchenSoundControl restaurantId={restaurant.id} />
            <button className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--color-surface)]" onClick={() => setFocusMode(false)} type="button">
              <Minimize2 className="h-3.5 w-3.5" />
              Salir
            </button>
          </section>
        ) : null}

        <NewOrderSoundAlert
          acknowledgementScope="kitchen"
          actionLabel="Ver cocina"
          description="Hay pedidos que acaban de entrar a preparación."
          onOpenAlerts={() => setActiveView("operacion")}
          orders={liveOrders}
          restaurantId={restaurant.id}
          title="Nuevo en cocina"
          watchStatuses={kitchenAlertStatuses}
        />
        {statusError ? <p role="alert" className="rounded-2xl bg-[var(--color-danger-soft)] p-3 text-sm font-bold text-[var(--color-danger-strong)]">{statusError}</p> : null}

        <section className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", focusMode && "hidden")}>
          <KitchenSummary icon={<Clock className="h-5 w-5" />} label="En cocina" value={groups.cocina.length} />
          <KitchenSummary icon={<AlertTriangle className="h-5 w-5" />} label="Tiempo cumplido" value={groups.vencidos.length} />
          <KitchenSummary icon={<Truck className="h-5 w-5" />} label="Preparados" value={groups.despacho.length} />
          <KitchenSummary icon={<History className="h-5 w-5" />} label="Historial" value={groups.historial.length} />
        </section>

        <div className={cn("flex gap-2 overflow-x-auto rounded-[1.25rem] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-sm", focusMode && "hidden")}>
          <KitchenViewButton active={activeView === "operacion"} count={activeOrdersCount} label="Operacion" onClick={() => setActiveView("operacion")} />
          <KitchenViewButton active={activeView === "historial"} count={groups.historial.length} label="Historial" onClick={() => setActiveView("historial")} />
        </div>

        {activeView === "operacion" ? (
          <div aria-label="Pedidos por estado de cocina" role="region" tabIndex={0} className="-mx-4 overflow-x-auto overscroll-x-contain px-4 pb-3 scroll-px-4 [scrollbar-width:thin] sm:-mx-6 sm:px-6 sm:scroll-px-6 lg:-mx-8 lg:px-8 lg:scroll-px-8 xl:mx-0 xl:overflow-visible xl:px-0">
            <section className="flex w-max snap-x snap-mandatory gap-4 touch-pan-x xl:grid xl:w-auto xl:grid-cols-3 xl:snap-none">
              <KitchenColumn
                description="Pedidos aprobados, contando contra su tiempo estimado."
                emptyDescription="Cuando caja apruebe pedidos apareceran aqui automaticamente."
                emptyTitle="Sin pedidos activos"
                icon={<Clock className="h-5 w-5" />}
                focusMode={focusMode}
                now={now}
                orders={groups.cocina}
                extendingOrderIds={extendingOrderIds}
                onExtendTime={extendPreparationTime}
                onMarkReady={(orderId) => updateStatus(orderId, "ready")}
                updatingOrderIds={pendingOrderIds}
                tone="info"
                title="En cocina"
              />
              <KitchenColumn
                description="Ya paso la meta; mantener visible hasta que caja lo marque listo."
                emptyDescription="Los pedidos dentro de tiempo no necesitan atencion extra."
                emptyTitle="Nada vencido"
                icon={<AlertTriangle className="h-5 w-5" />}
                focusMode={focusMode}
                now={now}
                orders={groups.vencidos}
                extendingOrderIds={extendingOrderIds}
                onExtendTime={extendPreparationTime}
                onMarkReady={(orderId) => updateStatus(orderId, "ready")}
                updatingOrderIds={pendingOrderIds}
                tone="danger"
                title="Tiempo cumplido"
              />
              <KitchenColumn
                description="Marcados listos desde caja/despacho; vigilar si nadie recoge."
                emptyDescription="Cuando caja marque un pedido listo aparecera aqui."
                emptyTitle="Nada listo"
                icon={<Truck className="h-5 w-5" />}
                focusMode={focusMode}
                now={now}
                orders={groups.despacho}
                tone="success"
                title="Listo para despacho"
              />
            </section>
          </div>
        ) : groups.historial.length ? (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {groups.historial.map((order) => (
              <KitchenCard key={order.id} now={now} order={order} />
            ))}
          </section>
        ) : (
          <EmptyState title="Sin historial" description="Los pedidos despachados o completados saldran de la operacion y apareceran aqui." />
        )}
      </div>
    </main>
  );
}

function KitchenSummary({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <Card className="flex items-center justify-between rounded-[1.25rem]">
      <div>
        <p className="text-sm font-semibold text-[var(--muted)]">{label}</p>
        <p className="mt-1 text-3xl font-black text-[var(--text)]">{value}</p>
      </div>
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--primary-light)] text-[var(--primary)]">{icon}</span>
    </Card>
  );
}

function KitchenViewButton({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button className={cn("h-11 shrink-0 rounded-full px-4 text-sm font-black", active ? "bg-[var(--primary)] text-[var(--color-on-primary)]" : "text-[var(--muted)] hover:bg-[var(--primary-light)]")} onClick={onClick} type="button">
      {label} ({count})
    </button>
  );
}

function KitchenColumn({
  title,
  description,
  emptyTitle,
  emptyDescription,
  icon,
  focusMode,
  tone,
  orders,
  now,
  extendingOrderIds,
  onExtendTime,
  onMarkReady,
  updatingOrderIds,
}: {
  extendingOrderIds?: Set<string>;
  updatingOrderIds?: Set<string>;
  onMarkReady?: (orderId: string) => Promise<boolean>;
  onExtendTime?: (orderId: string, minutes: 5 | 10) => Promise<void>;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: ReactNode;
  focusMode: boolean;
  tone: "info" | "warning" | "success" | "danger";
  orders: Order[];
  now: Date;
}) {
  return (
    <section
      className={cn(
        "min-h-[28rem] w-[86vw] min-w-[19rem] max-w-[25rem] shrink-0 snap-start overflow-y-auto overscroll-contain rounded-[1.35rem] border border-[var(--border)] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-card)] [scrollbar-width:thin] sm:w-[21rem] xl:w-auto xl:max-w-none",
        focusMode ? "max-h-[calc(100vh-7rem)] xl:max-h-[calc(100vh-7rem)]" : "max-h-[calc(100vh-18rem)] xl:max-h-none xl:min-h-0 xl:overflow-visible",
      )}
    >
      <div className="sticky top-0 z-10 mb-3 rounded-[1.1rem] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm xl:static xl:shadow-none">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-black leading-tight text-[var(--text)]">{title}</p>
            <p className="mt-1 text-xs font-semibold leading-5 text-[var(--muted)]">{description}</p>
          </div>
          <span
            className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
              tone === "success" && "bg-[var(--color-success-soft)] text-[var(--color-success-strong)]",
              tone === "warning" && "bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]",
              tone === "danger" && "bg-[var(--color-danger-soft)] text-[var(--color-danger-strong)]",
              tone === "info" && "bg-[var(--color-info-soft)] text-[var(--color-info-strong)]",
            )}
          >
            {icon}
          </span>
        </div>
        <div className="mt-3 rounded-full bg-[var(--primary-light)] px-3 py-1 text-center text-xs font-black text-[var(--primary)]">
          {orders.length} pedidos
        </div>
      </div>

      {orders.length ? (
        <div className="grid gap-3">
          {orders.map((order) => (
            <KitchenCard key={order.id} now={now} order={order} extending={extendingOrderIds?.has(order.id)} onExtendTime={onExtendTime} onMarkReady={onMarkReady} updating={updatingOrderIds?.has(order.id)} />
          ))}
        </div>
      ) : (
        <div className="rounded-[1.1rem] border border-dashed border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-sm font-black text-[var(--text)]">{emptyTitle}</p>
          <p className="mt-1 text-xs font-semibold leading-5 text-[var(--muted)]">{emptyDescription}</p>
        </div>
      )}
    </section>
  );
}

function KitchenCard({
  order,
  now,
  extending,
  onExtendTime,
  onMarkReady,
  updating,
}: {
  extending?: boolean;
  updating?: boolean;
  onMarkReady?: (orderId: string) => Promise<boolean>;
  onExtendTime?: (orderId: string, minutes: 5 | 10) => Promise<void>;
  order: Order;
  now: Date;
}) {
  const dueAt = kitchenDueDate(order);
  const remainingMinutes = minutesUntil(dueAt, now);
  const isReady = order.status === "ready";
  const isDelivered = order.status === "delivered";
  const readyWaitMinutes = isReady ? minutesSince(order.readyAt ?? kitchenStartDate(order), now) : 0;
  const readyWaitingTooLong = isReady && readyWaitMinutes >= READY_PICKUP_WARNING_MINUTES;
  const isOverdue = !isReady && !isDelivered && remainingMinutes <= 0;
  const groupedItems = useMemo(() => groupKitchenOrderItems(order.items), [order.items]);
  const tone = kitchenCardTone({
    isDelivered,
    isOverdue,
    isReady,
    readyWaitingTooLong,
    readyWaitMinutes,
    remainingMinutes,
  });

  return (
    <Card className={cn("overflow-hidden rounded-[1rem] p-0", (isOverdue || readyWaitingTooLong) && "border-[var(--color-danger-strong)]")}>
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[var(--muted)]">Pedido</p>
            <h2 className="truncate text-3xl font-semibold leading-none text-[var(--text)]">{order.orderNumber}</h2>
          </div>
          <span className={cn("shrink-0 rounded-full border px-2.5 py-1 text-xs font-black", tone.className)}>
            {tone.value}
          </span>
        </div>
      </div>

      <div className="space-y-2 p-3">
        <div className="space-y-1.5">
          {groupedItems.map((item) => (
            <div className="rounded-xl bg-[var(--color-surface)] px-2.5 py-2" key={item.productName}>
              <div className="flex items-start gap-2">
                <span className="grid h-7 min-w-7 shrink-0 place-items-center rounded-lg bg-[var(--primary)] px-1 text-sm font-black text-[var(--color-on-primary)]">{item.quantity}x</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="break-words text-sm font-black leading-5 text-[var(--text)]">{item.productName}</p>
                    <span className="shrink-0 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-black text-[var(--muted)]">{item.prepMinutes} min</span>
                  </div>
                  {item.details.length ? (
                    <div className="mt-1 grid gap-0.5">
                      {item.details.map((detail) => (
                        <p className="text-xs font-bold leading-4 text-[var(--muted)]" key={detail.label}>
                          {detail.quantity}x {detail.label}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>

        {!isReady && !isDelivered && onExtendTime ? (
          <div className="rounded-xl border border-[var(--border)] p-2.5">
            <p className="text-xs font-bold text-[var(--muted)]">{order.etaAdjustmentMinutes ? `Tiempo ampliado: +${order.etaAdjustmentMinutes} min` : "¿Necesitas más tiempo?"}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {([5, 10] as const).map((minutes) => <button
                aria-label={`Ampliar ${minutes} minutos el pedido ${order.orderNumber}`}
                className="min-h-11 rounded-xl bg-[var(--primary-light)] text-sm font-black text-[var(--primary)] disabled:opacity-50"
                disabled={extending || (order.etaAdjustmentMinutes ?? 0) + minutes > 180}
                key={minutes} onClick={() => void onExtendTime(order.id, minutes)} type="button"
              >{extending ? "Guardando…" : `+${minutes} min`}</button>)}
            </div>
            <p className="mt-2 text-[11px] font-semibold text-[var(--muted)]">También actualiza el tiempo del cliente.</p>
          </div>
        ) : null}

        {!isReady && !isDelivered && onMarkReady ? <button
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-black text-[var(--color-on-primary)] disabled:opacity-50"
          disabled={updating} onClick={() => void onMarkReady(order.id)} type="button"
          aria-label={`Marcar listo el pedido ${order.orderNumber}`}
        >{updating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{updating ? "Guardando…" : "Marcar listo"}</button> : null}

        {order.paymentReceiptUrl || groupReceiptLinksFromNotes(order.notes).length ? (
          <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
            <summary className="cursor-pointer text-xs font-black text-[var(--muted)]">Comprobantes</summary>
            <KitchenReceiptControls order={order} />
          </details>
        ) : null}
      </div>
    </Card>
  );
}

function kitchenCardTone({
  isDelivered,
  isOverdue,
  isReady,
  readyWaitingTooLong,
  readyWaitMinutes,
  remainingMinutes,
}: {
  isDelivered: boolean;
  isOverdue: boolean;
  isReady: boolean;
  readyWaitingTooLong: boolean;
  readyWaitMinutes: number;
  remainingMinutes: number;
}) {
  if (isDelivered) {
    return {
      eyebrow: "Historial",
      label: "Completado",
      value: "Cerrado",
      className: "border-[var(--color-neutral-100)] bg-[var(--color-neutral-100)] text-[var(--color-body)]",
    };
  }

  if (readyWaitingTooLong) {
    return {
      eyebrow: "Sin recoger",
      label: "Atencion",
      value: `+${elapsedLabel(readyWaitMinutes)}`,
      className: "border-[var(--color-danger-strong)] bg-[var(--color-danger-strong)] text-[var(--color-on-primary)]",
    };
  }

  if (isReady) {
    return {
      eyebrow: "Preparado",
      label: "Esperando",
      value: "Listo",
      className: "border-[var(--color-success-soft)] bg-[var(--color-success-soft)] text-[var(--color-success-strong)]",
    };
  }

  if (isOverdue) {
    return {
      eyebrow: "Tiempo cumplido",
      label: "Rojo",
      value: `+${elapsedLabel(Math.abs(remainingMinutes))}`,
      className: "border-[var(--color-danger-strong)] bg-[var(--color-danger-strong)] text-[var(--color-on-primary)]",
    };
  }

  if (remainingMinutes <= 3) {
    return {
      eyebrow: "Por salir",
      label: "Atento",
      value: `${Math.max(remainingMinutes, 1)} min`,
      className: "border-[var(--color-warning-soft)] bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]",
    };
  }

  return {
    eyebrow: "En cocina",
    label: "En tiempo",
    value: `${remainingMinutes} min`,
    className: "border-[var(--color-info-soft)] bg-[var(--color-info-soft)] text-[var(--color-info-strong)]",
  };
}

function KitchenSoundControl({ restaurantId }: { restaurantId: string }) {
  const [enabled, setEnabled] = useState(() => readOrderAlertSoundEnabled(restaurantId));
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => { audioRef.current?.pause(); }, []);
  return <div>
    <button aria-pressed={enabled} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-black" onClick={() => {
      const next = !enabled;
      setEnabled(next);
      writeOrderAlertSoundEnabled(restaurantId, next);
      setError("");
      if (next) {
        audioRef.current ??= getOrderAlertAudio();
        audioRef.current.volume = 0.78;
        void audioRef.current.play().catch(() => { setError("No se pudo reproducir. Revisa el volumen y vuelve a activar."); });
      } else audioRef.current?.pause();
    }} type="button">{enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}{enabled ? "Sonido activado" : "Activar sonido"}</button>
    {error ? <p role="alert" className="max-w-xs text-xs">{error}</p> : null}
  </div>;
}
