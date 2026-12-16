"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useRealtimeBroadcast } from "@/lib/client/use-realtime-broadcast";
import { addSelection, liveCheckoutRequest } from "@/lib/live-checkout/client";
import type { CartSelection, LiveCart, LivePayment } from "@/lib/live-checkout/types";
import { createCustomerClient } from "@/lib/supabase/customer-client";
import { formatMoney } from "@/lib/utils/money";
import type { Product, ProductConfiguration } from "@/types/product.types";
import { LiveCartItems } from "./LiveCartItems";
import { LiveCheckoutCatalog } from "./LiveCheckoutCatalog";
import { LiveCheckoutPayment } from "./LiveCheckoutPayment";

const labels = {
  building: "Armando pedido", ready: "Caja revisará tu pedido", reviewed: "Revisa y confirma el total",
  confirmed: "Caja está preparando tu QR", awaiting_payment: "Paga con QR bancario", completed: "Pago confirmado", cancelled: "Pedido cancelado",
};

export function LiveCheckoutGuest({ restaurantId, restaurantName, code, menuUrl, whatsappUrl, products, configuration, currency }: {
  restaurantId: string; restaurantName: string; code?: string; menuUrl: string; whatsappUrl?: string;
  products: Product[]; configuration: ProductConfiguration; currency: string;
}) {
  const [cart, setCart] = useState<LiveCart | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [payment, setPayment] = useState<LivePayment>();
  const [admitted, setAdmitted] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState<boolean>();
  const [message, setMessage] = useState("");
  const mutation = useRef(false);
  const syncSequence = useRef(0);

  const refresh = useCallback(async () => {
    if (mutation.current) return;
    const sequence = ++syncSequence.current;
    try {
      const data = await liveCheckoutRequest<{ cart: LiveCart | null; admitted: boolean; enabled?: boolean; payment?: LivePayment }>(restaurantId);
      if (sequence !== syncSequence.current || mutation.current) return;
      setCart(data.cart);
      setPayment(data.payment);
      setAdmitted(data.admitted);
      setEnabled(data.enabled ?? true);
    } catch (error) {
      if (sequence === syncSequence.current) setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);
  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [refresh]);
  useEffect(() => {
    const { data } = createCustomerClient().auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useRealtimeBroadcast({
    enabled: Boolean(cart?.topic), topic: cart?.topic ?? "", fallbackIntervalMs: 15_000,
    onChange: refresh, onConnectionChange: setConnected,
  });

  async function submit(body: object) {
    if (mutation.current) return;
    mutation.current = true;
    syncSequence.current++;
    setBusy(true);
    setMessage("");
    try {
      const result = await liveCheckoutRequest<{ cart?: LiveCart; admitted?: boolean; payment?: LivePayment }>(restaurantId, body);
      if (result.cart) setCart(result.cart);
      if (result.payment) setPayment(result.payment);
      if (result.admitted) setAdmitted(true);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      mutation.current = false;
      setBusy(false);
      void refresh();
    }
  }

  function validateLocation() {
    if (!navigator.geolocation || !code) {
      setMessage("Escanea el QR presencial de la sucursal para volver a validar tu acceso.");
      return;
    }
    setBusy(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(({ coords }) => void submit({
      action: "validate", code, latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy,
    }), () => {
      setBusy(false);
      setMessage("Activa la ubicación del navegador para validar tu acceso.");
    }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
  }

  async function changeItems(items: CartSelection[]) {
    if (!cart || cart.status === "cancelled") return submit({ action: "start", items });
    return submit({ action: "edit", id: cart.id, version: cart.version, items, name: name?.trim() ?? cart.name });
  }

  const active = cart && cart.status !== "completed" && cart.status !== "cancelled";
  const canBrowse = enabled && (active || admitted) && cart?.status !== "completed";
  const paymentLocked = cart?.status === "confirmed" || cart?.status === "awaiting_payment";
  const locked = busy || !enabled || paymentLocked;
  const customerName = name ?? cart?.name ?? "";

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-7 pb-12 text-[var(--text)] sm:px-6">
      <header className="rounded-2xl bg-[#12355B] px-5 py-5 text-white">
        <p className="text-sm text-white/85">{restaurantName}</p>
        <h1 className="mt-1 text-2xl font-bold">Pedido en el local</h1>
      </header>

      {loading && <p role="status">Recuperando tu pedido…</p>}
      {!loading && !canBrowse && cart?.status !== "completed" && (
        <section className="space-y-3 rounded-xl border border-[var(--border)] p-4">
          <h2 className="font-semibold">{enabled ? "Valida tu ubicación" : "Pedidos en vivo no está disponible"}</h2>
          {enabled && <p className="text-sm text-[var(--muted)]">Usamos tu ubicación una vez para comprobar que estás cerca del mostrador.</p>}
          {enabled && code && <Button variant="accent" disabled={busy} onClick={validateLocation}>{busy ? "Validando…" : "Validar ubicación"}</Button>}
          {enabled && !code && <p className="text-sm">Escanea el QR del mostrador para iniciar un pedido presencial.</p>}
        </section>
      )}

      {message && <p role="alert" className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">{message}</p>}
      {cart && (
        <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="Mi pedido">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Mi pedido <span className="ml-2 rounded-md bg-[#C7F000] px-2 py-1 text-sm text-[#12355B]">{cart.code}</span></h2>
            <p role="status" className="text-sm">{labels[cart.status]}</p>
          </div>
          {active && connected === false && <p className="text-sm text-[var(--muted)]" role="status">Restableciendo conexión con caja…</p>}
          {active && <LiveCartItems cart={cart} currency={currency} disabled={locked} onQuantity={(index, quantity) => void changeItems(
            cart.items.map((item, row) => row === index ? { ...item, quantity } : item).filter((item) => item.quantity > 0),
          )} />}
          {cart.status !== "cancelled" && <p className="flex justify-between font-bold"><span>Total</span><span>{formatMoney(cart.total, currency)}</span></p>}
          {cart.status === "building" && <form className="space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            await submit({ action: "ready", id: cart.id, version: cart.version, name: customerName,
              email: signedIn ? undefined : email.trim() || undefined });
          }}>
            <label className="block text-sm" htmlFor="live-guest-name">Tu nombre</label>
            <Input id="live-guest-name" value={customerName} maxLength={60} onChange={(event) => setName(event.target.value)} />
            {!signedIn && <>
              <label className="block text-sm" htmlFor="live-guest-email">Correo electrónico (opcional)</label>
              <Input id="live-guest-email" type="email" autoComplete="email" maxLength={254} value={email}
                onChange={(event) => setEmail(event.target.value)} />
            </>}
            <Button type="submit" variant="accent" disabled={locked}>Solicitar atención</Button>
          </form>}
          {cart.status === "reviewed" && <Button variant="accent" disabled={locked} onClick={() => void submit({ action: "confirm", id: cart.id, version: cart.version })}>Confirmar {formatMoney(cart.total, currency)}</Button>}
          {cart.status === "awaiting_payment" && (
            <div className="space-y-3">
              <LiveCheckoutPayment payment={payment} />
              {payment?.image && <p className="text-sm text-[var(--muted)]">Abre el QR desde la galería si tu banco lo permite o escanéalo en caja.</p>}
              <Button variant="secondary" disabled={busy} onClick={() => void submit({
                action: "verify-payment", id: cart.id, version: cart.version,
              })}>{busy ? "Consultando…" : "Verificar pago"}</Button>
            </div>
          )}
          {active && !paymentLocked && <Button variant="ghost" disabled={busy} onClick={() => {
            if (window.confirm("¿Cancelar este pedido?")) void submit({ action: "cancel", id: cart.id, version: cart.version });
          }}>Cancelar pedido</Button>}
          {cart.status === "completed" && <p className="text-sm">Tu pedido ya fue registrado. Conserva el código para identificarlo en caja.</p>}
        </section>
      )}

      {canBrowse && !paymentLocked && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Menú</h2>
          <LiveCheckoutCatalog products={products} configuration={configuration} currency={currency} disabled={locked}
            onAdd={(item) => void changeItems(addSelection(active ? cart : null, item))} />
        </section>
      )}
      <nav aria-label="Otras formas de pedir" className="flex flex-wrap gap-4 text-sm underline underline-offset-4">
        <a href={menuUrl}>Abrir menú web</a>
        {whatsappUrl && <a href={whatsappUrl} rel="noreferrer">Pedir por WhatsApp</a>}
      </nav>
    </main>
  );
}
