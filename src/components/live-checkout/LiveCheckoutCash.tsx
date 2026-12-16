"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useRealtimeBroadcast } from "@/lib/client/use-realtime-broadcast";
import { addSelection, liveCheckoutRequest } from "@/lib/live-checkout/client";
import type { LiveCart, LivePayment, LiveSettings } from "@/lib/live-checkout/types";
import { formatMoney } from "@/lib/utils/money";
import type { Product, ProductConfiguration } from "@/types/product.types";
import { LiveCartItems } from "./LiveCartItems";
import { LiveCheckoutCatalog } from "./LiveCheckoutCatalog";
import { LiveCheckoutPayment } from "./LiveCheckoutPayment";

type CashData = { carts: LiveCart[]; settings: LiveSettings; canManage: boolean; entryCode: string | null };
type CashProps = {
  restaurantId: string; restaurantSlug: string; currency: string; cashOpen: boolean;
  products: Product[]; configuration: ProductConfiguration;
};

const groups: { statuses: LiveCart["status"][]; label: string }[] = [
  { statuses: ["ready"], label: "Listos para revisar" },
  { statuses: ["reviewed", "confirmed", "awaiting_payment"], label: "Esperando pago" },
  { statuses: ["building"], label: "Armando pedido" },
];
const statuses = { building: "Armando pedido", ready: "Solicitó atención", reviewed: "Esperando confirmación", confirmed: "Cliente confirmó el total", awaiting_payment: "Esperando confirmación bancaria", completed: "Cobrado", cancelled: "Cancelado" };

export function LiveCheckoutCash(props: CashProps) {
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Pedidos en vivo</h2>
        <Button type="button" variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Cerrar bandeja" : "Abrir bandeja"}</Button>
      </div>
      {open && <CashBandeja {...props} />}
    </section>
  );
}

function CashBandeja({ restaurantId, restaurantSlug, currency, cashOpen, products, configuration }: CashProps) {
  const [data, setData] = useState<CashData>();
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [payment, setPayment] = useState<LivePayment>();
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState<boolean>();
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [qrcode, setQrcode] = useState("");
  const [versionClock, setVersionClock] = useState(0);
  const generation = useRef(0);
  const mutation = useRef(false);

  const reload = useCallback(async () => {
    if (mutation.current) return;
    const current = ++generation.current;
    try {
      const next = await liveCheckoutRequest<CashData>(restaurantId, undefined, true);
      if (current === generation.current) setData(next);
    } catch (error) {
      if (current === generation.current) setMessage((error as Error).message);
    }
  }, [restaurantId]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [reload]);
  useEffect(() => {
    const clock = window.setInterval(() => setVersionClock(Date.now()), 15_000);
    return () => window.clearInterval(clock);
  }, []);
  useRealtimeBroadcast({
    enabled: Boolean(data?.settings.enabled || data?.carts.some((cart) => cart.status === "awaiting_payment")), privateChannel: true,
    topic: `live-checkout-cash:${restaurantId}`, fallbackIntervalMs: 15_000, onChange: reload, onConnectionChange: setConnected,
  });

  async function submit(body: object) {
    if (mutation.current) return;
    mutation.current = true;
    generation.current++;
    setBusy(true);
    setMessage("");
    setNotice("");
    setPayment(undefined);
    try {
      const { cart, payment } = await liveCheckoutRequest<{ cart?: LiveCart; payment?: LivePayment }>(restaurantId, body);
      if (payment) setPayment(payment);
      if (cart?.status === "completed") {
        setSelectedId("");
        setNotice(`Pedido ${cart.code} cobrado por ${formatMoney(cart.total, currency)}.`);
      } else if (cart?.status === "cancelled") {
        setSelectedId("");
        setNotice(`Pedido ${cart.code} cancelado.`);
      } else if (cart) {
        setData((previous) => previous ? { ...previous, carts: previous.carts.map((current) => current.id === cart.id ? cart : current) } : previous);
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      mutation.current = false;
      setBusy(false);
      void reload();
    }
  }

  const entryCode = data?.entryCode;
  useEffect(() => {
    if (!entryCode) return;
    let active = true;
    const url = new URL(`/r/${encodeURIComponent(restaurantSlug)}/en-vivo`, window.location.origin);
    url.searchParams.set("qr", entryCode);
    void import("qrcode").then((qr) => qr.toDataURL(url.href, { width: 400, margin: 3 })).then((image) => {
      if (active) setQrcode(image);
    }).catch(() => { if (active) setMessage("No se pudo generar el QR presencial."); });
    return () => { active = false; };
  }, [entryCode, restaurantSlug]);

  const activeCarts = data?.carts.filter((cart) => (cart.status === "awaiting_payment" || Date.parse(cart.expiresAt) > versionClock)) ?? [];
  const selected = activeCarts.find((cart) => cart.id === selectedId);
  const term = search.trim().toLowerCase();
  const visible = activeCarts.filter((cart) => cart.code.toLowerCase().includes(term) || cart.name.toLowerCase().includes(term));
  const bankPending = selected?.status === "awaiting_payment";
  const enabled = data?.settings.enabled ?? false;

  return (
    <div className="space-y-4">
      {message && <p role="alert" className="rounded-lg border border-[var(--border)] p-3 text-sm">{message}</p>}
      {notice && <p role="status" className="rounded-lg border border-[var(--border)] p-3 text-sm">{notice}</p>}
      {!data && !message && <p role="status">Cargando pedidos…</p>}
      {data?.canManage && <CashSettings key={JSON.stringify(data.settings)} settings={data.settings} busy={busy} onSave={(settings) => void submit({ action: "settings", ...settings })} />}
      {enabled && qrcode && <details className="rounded-lg border border-[var(--border)] p-3">
        <summary className="cursor-pointer font-medium">QR presencial de la sucursal</summary>
        {/* The QR is generated locally in the browser as a data URL. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="my-3 w-48 rounded-lg bg-white" width={192} height={192} src={qrcode} alt="QR para iniciar un pedido presencial" />
        <a className={buttonClasses("secondary")} href={qrcode} download="yopido-qr-presencial.png">Descargar QR</a>
      </details>}
      {data && !enabled && <p className="text-sm text-[var(--muted)]">Pedidos en vivo está desactivado en esta sucursal.</p>}
      {enabled && connected === false && <p className="text-sm text-[var(--muted)]" role="status">Restableciendo conexión en tiempo real…</p>}
      {data && (enabled || activeCarts.length > 0) && (
        <div className="grid gap-5 xl:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
          <div className="space-y-3">
            <p className="text-sm font-semibold">{activeCarts.length} {activeCarts.length === 1 ? "sesión activa" : "sesiones activas"}</p>
            <Input aria-label="Buscar por código o nombre" placeholder="Buscar por código o nombre" value={search} onChange={(event) => setSearch(event.target.value)} />
            {!visible.length && <p className="text-sm text-[var(--muted)]">{term ? "No hay coincidencias." : "Aún no hay pedidos en vivo."}</p>}
            {groups.map((group) => {
              const rows = visible.filter((cart) => group.statuses.includes(cart.status));
              return rows.length > 0 && <div key={group.label} className="space-y-2">
                <h3 className="text-sm font-semibold">{group.label}</h3>
                {rows.map((cart) => (
                  <button type="button" aria-pressed={selectedId === cart.id} className="flex w-full flex-wrap justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-3 text-left hover:bg-[var(--color-hover)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] aria-pressed:border-[var(--primary)]"
                    key={cart.id} onClick={() => { setSelectedId(cart.id); setPayment(undefined); setCatalogOpen(false); }}>
                    <span><strong>{cart.code}</strong> {cart.name || "Sin nombre"}<br /><small className="text-[var(--muted)]">{statuses[cart.status]}</small></span>
                    <span className="tabular-nums">{formatMoney(cart.total, currency)}</span>
                  </button>
                ))}
              </div>;
            })}
          </div>
          {selected && <section className="space-y-3 rounded-xl border border-[var(--border)] p-4" aria-label="Detalle del pedido">
            <h3 className="text-lg font-bold">{selected.code} {selected.name}</h3>
            <p className="text-sm text-[var(--muted)]">{statuses[selected.status]} · Activo a las {new Date(selected.lastActivity).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", timeZone: data.settings.timezone })}</p>
            <LiveCartItems cart={selected} currency={currency} disabled={busy || !enabled || bankPending} onQuantity={(index, quantity) => void submit({
              action: "staff-edit", id: selected.id, version: selected.version, name: selected.name,
              items: selected.items.map((item, row) => row === index ? { ...item, quantity } : item).filter((item) => item.quantity > 0),
            })} />
            <p className="flex justify-between font-bold"><span>Total</span><span>{formatMoney(selected.total, currency)}</span></p>
            <div className="flex flex-wrap gap-2">
              {enabled && !bankPending && <Button type="button" variant="secondary" onClick={() => setCatalogOpen(!catalogOpen)} aria-expanded={catalogOpen}>Añadir productos</Button>}
              {selected.status === "ready" && <Button type="button" variant="accent" disabled={busy || !enabled}
                onClick={() => void submit({ action: "review", id: selected.id, version: selected.version })}>Enviar total al cliente</Button>}
              <Button type="button" variant="ghost" disabled={busy} onClick={() => {
                if (window.confirm(bankPending ? "¿Solicitar al banco la cancelación de este QR?" : "¿Cancelar este pedido?")) void submit({ action: "staff-cancel", id: selected.id, version: selected.version });
              }}>Cancelar pedido</Button>
            </div>
            {catalogOpen && enabled && !bankPending && <LiveCheckoutCatalog products={products} configuration={configuration} currency={currency} disabled={busy}
              onAdd={(item) => void submit({ action: "staff-edit", id: selected.id, version: selected.version, name: selected.name, items: addSelection(selected, item) })} />}
            {((selected.status === "confirmed" && enabled) || bankPending) && (
              <div className="space-y-3 rounded-lg bg-[var(--color-surface)] p-3">
                {bankPending && <LiveCheckoutPayment payment={payment} />}
                {!cashOpen && !bankPending && <p className="text-sm">Abre la caja para poder generar el QR.</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="accent" disabled={busy || (!cashOpen && !bankPending)} onClick={() => void submit({
                    action: "bank-qr", id: selected.id, version: selected.version,
                  })}>{bankPending ? "Mostrar QR en caja" : "Generar QR bancario"}</Button>
                  {bankPending && <Button type="button" variant="secondary" disabled={busy} onClick={() => void submit({
                    action: "staff-verify-payment", id: selected.id, version: selected.version,
                  })}>Verificar pago</Button>}
                  {!bankPending && <Button type="button" variant="secondary" disabled={busy} onClick={() => void submit({
                    action: "staff-edit", id: selected.id, version: selected.version, name: selected.name, items: selected.items,
                  })}>Volver a revisar</Button>}
                </div>
              </div>
            )}
          </section>}
        </div>
      )}
    </div>
  );
}

function CashSettings({ settings, busy, onSave }: { settings: LiveSettings; busy: boolean; onSave: (settings: LiveSettings) => void }) {
  const [draft, setDraft] = useState(settings);
  return (
    <details className="rounded-lg border border-[var(--border)] p-3">
      <summary className="cursor-pointer font-medium">Configuración de la sucursal</summary>
      <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); onSave(draft); }}>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })} /> Activar pedidos en vivo</label>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">Radio en metros<Input type="number" required min={25} max={500} value={draft.radius} onChange={(event) => setDraft({ ...draft, radius: Number(event.target.value) })} /></label>
          <label className="text-sm">Límite de sesiones<Input type="number" required min={1} max={500} value={draft.capacity} onChange={(event) => setDraft({ ...draft, capacity: Number(event.target.value) })} /></label>
          <label className="text-sm">Inactividad en minutos<Input type="number" required min={5} max={60} value={draft.idle} onChange={(event) => setDraft({ ...draft, idle: Number(event.target.value) })} /></label>
          <label className="text-sm">Cierre diario<Input type="time" required value={draft.cutoff} onChange={(event) => setDraft({ ...draft, cutoff: event.target.value })} /></label>
          <label className="text-sm">Zona horaria<Input required maxLength={60} value={draft.timezone} onChange={(event) => setDraft({ ...draft, timezone: event.target.value })} /></label>
        </div>
        <Button type="submit" disabled={busy}>Guardar configuración</Button>
      </form>
    </details>
  );
}
