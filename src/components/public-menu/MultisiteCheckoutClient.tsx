"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Bike, ChevronLeft, MapPin, Route, ShoppingBag, Store, WalletCards } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { createPublicMultisiteOrderAction } from "@/app/pedido/multi/actions";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { GoogleLocationFields } from "@/components/location/GoogleLocationFields";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { planMultisiteGroupOrder } from "@/lib/group-orders/multisite-planner";
import { clearCart, listActiveCarts, type StoredRestaurantCart } from "@/lib/utils/cart";
import { formatDistance } from "@/lib/utils/geo-distance";
import { formatMoney } from "@/lib/utils/money";

type RestaurantLocation = {
  id: string;
  slug: string;
  name: string;
  latitude?: number;
  longitude?: number;
};

type ActiveCart = StoredRestaurantCart & { restaurantId: string };

const errorLabels: Record<string, string> = {
  create: "No se pudo crear el pedido. Revisa los productos e inténtalo nuevamente.",
  "invalid-cart": "Uno de los carritos ya no es válido. Vuelve al menú y revísalo.",
  invalid: "Completa los datos de entrega para continuar.",
  minimum: "Uno de los locales no alcanza su pedido mínimo.",
  "no-open-cash": "Uno de los locales no tiene caja operativa en este momento.",
  "bank-unavailable": "Un local no tiene cuenta bancaria habilitada ni respaldo Yopido autorizado. Configura la cuenta o elige efectivo.",
  "product-not-found": "Un producto cambió o ya no está disponible.",
  "product-configuration": "Revisa las variantes o adicionales de un producto.",
  "restaurant-unavailable": "Uno de los locales ya no recibe pedidos a domicilio.",
  "restaurant-location": "Falta la ubicación de uno de los locales. Prueba con otro carrito.",
  "outside-hours": "Uno de los locales está cerrado en este momento.",
  "route-unavailable": "Estos locales no pueden unirse en una sola ruta segura. Deben estar a menos de 3 km del destino y la ruta debe ser corta.",
  "rider-fee": "La oferta para la moto está fuera del rango sugerido. Revísala e intenta de nuevo.",
  "rate-limit": "Hiciste varios intentos. Espera unos minutos antes de volver a enviar.",
  "service-role-required": "El checkout no está listo en este entorno. Intenta más tarde.",
};

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button className="mt-4 w-full" disabled={disabled || pending} size="lg" type="submit">
      <WalletCards className="h-4 w-4" />
      {pending ? "Creando pedido..." : "Confirmar un solo pedido"}
    </Button>
  );
}

export function MultisiteCheckoutClient({ error, restaurants }: { error?: string; restaurants: RestaurantLocation[] }) {
  const [carts, setCarts] = useState<ActiveCart[]>([]);
  const [deliveryLocation, setDeliveryLocation] = useState<{ latitude: number; longitude: number; mapsUrl: string }>();
  const [riderFee, setRiderFee] = useState("");
  const [requestId] = useState(() => (typeof crypto === "undefined" ? "" : crypto.randomUUID()));
  const restaurantBySlug = useMemo(() => new Map(restaurants.map((restaurant) => [restaurant.slug, restaurant])), [restaurants]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCarts(
        listActiveCarts()
          .map((cart) => {
            const restaurant = restaurantBySlug.get(cart.restaurantSlug);
            return restaurant ? { ...cart, restaurantId: cart.restaurantId || restaurant.id } : null;
          })
          .filter((cart): cart is ActiveCart => Boolean(cart)),
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [restaurantBySlug]);

  const selected = carts.slice(0, 3);
  const tooManyCarts = carts.length > 3;
  const plan = useMemo(() => {
    if (!deliveryLocation || selected.length < 2) return null;
    const candidates = selected.flatMap((cart) => {
      const restaurant = restaurants.find((candidate) => candidate.id === cart.restaurantId);
      if (restaurant?.latitude == null || restaurant.longitude == null) return [];
      return [
        {
          id: restaurant.id,
          restaurantId: restaurant.id,
          name: restaurant.name,
          location: { latitude: restaurant.latitude, longitude: restaurant.longitude },
          prepTimeMinutes: 16,
        },
      ];
    });
    if (candidates.length !== selected.length) return null;
    return planMultisiteGroupOrder({
      destination: deliveryLocation,
      candidates,
      radiusKm: 3,
      maxPickups: 3,
    });
  }, [deliveryLocation, restaurants, selected]);

  useEffect(() => {
    if (!plan?.feasible) return;
    const timer = window.setTimeout(() => setRiderFee(plan.riderPricing.suggestedRiderFee.toFixed(2)), 0);
    return () => window.clearTimeout(timer);
  }, [plan?.feasible, plan?.riderPricing.suggestedRiderFee]);

  const subtotal = selected.reduce((sum, cart) => sum + cart.items.reduce((itemSum, item) => itemSum + item.price * item.quantity, 0), 0);
  const selectedFee = Number(riderFee);
  const total = subtotal + (Number.isFinite(selectedFee) ? selectedFee : 0);
  const formCarts = selected.map((cart) => ({
    restaurantId: cart.restaurantId,
    restaurantSlug: cart.restaurantSlug,
    items: cart.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      optionIds: item.optionIds ?? [],
      quantity: item.quantity,
      notes: item.notes,
    })),
  }));
  const canSubmit =
    !tooManyCarts &&
    selected.length >= 2 &&
    selected.length <= 3 &&
    Boolean(deliveryLocation) &&
    Boolean(plan?.feasible) &&
    Number.isFinite(selectedFee) &&
    selectedFee >= (plan?.riderPricing.customerMinimumFee ?? Infinity) &&
    selectedFee <= (plan?.riderPricing.customerMaximumFee ?? -Infinity);

  function removeCart(slug: string) {
    clearCart(slug);
    setCarts((current) => current.filter((cart) => cart.restaurantSlug !== slug));
  }

  return (
    <main className="public-brand-theme flex-1 bg-[var(--color-background)]">
      {/* Architectural Top Bar */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-secondary-text)] transition hover:text-[var(--primary)]" href="/">
            <ChevronLeft className="h-4 w-4" />
            Volver al inicio
          </Link>
          <Link aria-label="yopido.shop" href="/">
            <BrandLogo className="h-6 w-auto" variant="light" />
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <header className="relative overflow-hidden rounded-[var(--radius-dialog)] bg-[#0B1F36] p-6 text-white shadow-[var(--shadow-primary)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_92%_12%,rgb(199_240_0_/_0.14)_0%,transparent_44%)]" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-control)] border border-white/15 bg-white/10 text-[#C7F000]">
                <Route className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C7F000]">Pedido multi-comercio</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-[1.75rem]">Un solo checkout, una sola moto</h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/75">
                  Agrupamos hasta tres locales cercanos, optimizamos el orden de recojo y pagas una sola entrega al recibir.
                </p>
              </div>
            </div>
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <span className="rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/85">Hasta 3 locales</span>
              <span className="rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/85">Radio 3 km</span>
            </div>
          </div>
        </header>

        {error ? (
          <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-[var(--radius-control)] border border-[rgb(220_38_38_/_0.2)] bg-[var(--color-danger-soft)] px-4 py-3 text-sm font-medium text-[var(--color-danger-strong)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorLabels[error] ?? "Revisa el pedido e inténtalo de nuevo."}</span>
          </div>
        ) : null}

        {!carts.length ? (
          <Card className="mt-6 flex flex-col items-center justify-center rounded-[var(--radius-dialog)] px-6 py-12 text-center sm:py-14">
            <div className="grid h-12 w-12 place-items-center rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">Todavía no tienes carritos para unir</h2>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--muted)]">
              Agrega productos desde al menos dos menús de yopido.shop y vuelve aquí para combinarlos en un solo envío.
            </p>
            <div className="mt-6 grid w-full max-w-lg gap-2.5 text-left sm:grid-cols-3">
              {[
                { step: "1", title: "Elige 2 o 3 locales", desc: "Agrega productos a cada carrito" },
                { step: "2", title: "Marca tu entrega", desc: "Calculamos la ruta óptima" },
                { step: "3", title: "Una sola moto", desc: "Ahorra en el costo de envío" },
              ].map((item) => (
                <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-3" key={item.step}>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[var(--primary)] text-xs font-semibold text-white">{item.step}</span>
                  <p className="mt-2 text-xs font-semibold text-[var(--text)]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">{item.desc}</p>
                </div>
              ))}
            </div>
            <Link className={buttonClasses("primary", "mt-6", "lg")} href="/">
              Explorar locales
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        ) : (
          <form action={createPublicMultisiteOrderAction} className="mt-6 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            <input name="requestId" type="hidden" value={requestId} />
            <input name="cartsJson" type="hidden" value={JSON.stringify(formCarts)} />
            <input name="deliveryLatitude" type="hidden" value={deliveryLocation?.latitude ?? ""} />
            <input name="deliveryLongitude" type="hidden" value={deliveryLocation?.longitude ?? ""} />
            <input name="deliveryMapsUrl" type="hidden" value={deliveryLocation?.mapsUrl ?? ""} />

            <div className="space-y-5">
              <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
                      <Store className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-[var(--text)]">Locales y productos</h2>
                      <p className="text-xs text-[var(--muted)]">Máximo 3 locales en una ruta.</p>
                    </div>
                  </div>
                  <Badge tone="neutral">{carts.length}/3</Badge>
                </div>

                <div className="mt-4 space-y-2.5">
                  {carts.map((cart, index) => {
                    const hidden = index >= 3;
                    return (
                      <article
                        className={`rounded-[var(--radius-control)] border p-3.5 ${hidden ? "border-dashed border-[var(--border)] opacity-60" : "border-[var(--border)] bg-[var(--color-surface)]"}`}
                        key={cart.restaurantSlug}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--text)]">{cart.restaurantName}</p>
                            <p className="mt-0.5 text-xs tabular-nums text-[var(--muted)]">
                              {cart.items.reduce((sum, item) => sum + item.quantity, 0)} productos ·{" "}
                              {formatMoney(cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}
                            </p>
                          </div>
                          <button
                            className="rounded-md px-2 py-1 text-xs font-medium text-[var(--color-danger-strong)] transition hover:bg-[var(--color-danger-soft)]"
                            onClick={() => removeCart(cart.restaurantSlug)}
                            type="button"
                          >
                            Quitar
                          </button>
                        </div>
                        {hidden ? (
                          <p className="mt-2 text-xs font-medium text-[var(--color-danger-strong)]">
                            Quita un carrito para continuar: se permiten hasta tres locales.
                          </p>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
                {carts.length === 1 ? (
                  <p className="mt-4 rounded-[var(--radius-control)] border border-[rgb(217_119_6_/_0.22)] bg-[var(--color-warning-soft)] p-3 text-xs font-medium text-[var(--color-warning-strong)]">
                    Para este flujo necesitas productos de dos o más locales.
                  </p>
                ) : null}
              </Card>

              <Card className="p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text)]">Destino y datos de entrega</h2>
                    <p className="text-xs text-[var(--muted)]">La ruta se valida con el punto exacto de entrega.</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs font-medium text-[var(--color-secondary-text)]">
                    Nombre
                    <Input name="customerName" required />
                  </label>
                  <label className="grid gap-1.5 text-xs font-medium text-[var(--color-secondary-text)]">
                    Celular
                    <Input inputMode="tel" name="customerPhone" required />
                  </label>
                </div>
                <label className="mt-3 grid gap-1.5 text-xs font-medium text-[var(--color-secondary-text)]">
                  Dirección
                  <Input name="customerAddress" placeholder="Calle, zona y número" required />
                </label>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs font-medium text-[var(--color-secondary-text)]">
                    <span>
                      Referencia <span className="text-[var(--muted)]">(opcional)</span>
                    </span>
                    <Input name="deliveryAddressDetail" placeholder="Edificio, timbre o indicación" />
                  </label>
                  <label className="grid gap-1.5 text-xs font-medium text-[var(--color-secondary-text)]">
                    <span>
                      Correo <span className="text-[var(--muted)]">(opcional)</span>
                    </span>
                    <Input inputMode="email" name="customerEmail" />
                  </label>
                </div>
                <div className="mt-4">
                  <GoogleLocationFields hideCoordinateInputs hideMapsUrlInput label="Marca el punto exacto de entrega" mapHeightClassName="h-64" onCoordinatesChange={setDeliveryLocation} showMapByDefault />
                </div>
              </Card>
            </div>

            <aside className="space-y-5">
              <Card className="p-5 sm:p-6 lg:sticky lg:top-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
                    <Bike className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text)]">Ruta y cobro</h2>
                    <p className="text-xs text-[var(--muted)]">El precio de productos se confirma al enviar.</p>
                  </div>
                </div>

                {!deliveryLocation ? (
                  <p className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-primary-100)] bg-[var(--primary-light)] p-3.5 text-xs font-medium leading-relaxed text-[var(--primary)]">
                    Marca tu destino en el mapa para calcular la ruta segura y la oferta sugerida para la moto.
                  </p>
                ) : null}

                {plan && !plan.feasible ? (
                  <p className="mt-4 rounded-[var(--radius-control)] border border-[rgb(220_38_38_/_0.2)] bg-[var(--color-danger-soft)] p-3.5 text-xs font-medium leading-relaxed text-[var(--color-danger-strong)]">
                    <AlertTriangle className="mr-1.5 inline h-4 w-4" />
                    La ruta no es viable para un solo recojo. Algunos locales están muy lejos o la comida esperaría demasiado.
                  </p>
                ) : null}

                {plan?.feasible ? (
                  <>
                    <ol className="mt-4 space-y-2">
                      {plan.stops.map((stop, index) => (
                        <li className="flex gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-3 text-sm" key={stop.id}>
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[var(--primary)] text-xs font-semibold tabular-nums text-white">{index + 1}</span>
                          <span className="min-w-0">
                            <b className="block truncate text-sm font-semibold text-[var(--text)]">{stop.name}</b>
                            <span className="text-xs text-[var(--muted)]">
                              Listo aprox. en {stop.estimatedReadyInMinutes} min · {formatDistance(stop.distanceToDestinationKm)} al destino
                            </span>
                          </span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-3.5">
                      <label className="grid gap-1.5 text-xs font-semibold text-[var(--text)]">
                        Oferta para la moto (Bs)
                        <Input
                          max={plan.riderPricing.customerMaximumFee}
                          min={plan.riderPricing.customerMinimumFee}
                          name="riderFee"
                          onChange={(event) => setRiderFee(event.target.value)}
                          step="0.5"
                          type="number"
                          value={riderFee}
                        />
                      </label>
                      <p className="mt-2 text-xs text-[var(--muted)]">
                        Sugerido: {formatMoney(plan.riderPricing.suggestedRiderFee)} · rango permitido {formatMoney(plan.riderPricing.customerMinimumFee)} a{" "}
                        {formatMoney(plan.riderPricing.customerMaximumFee)}.
                      </p>
                    </div>
                  </>
                ) : null}

                <div className="mt-5 space-y-2 border-t border-[var(--border)] pt-4 text-sm text-[var(--color-secondary-text)]">
                  <div className="flex justify-between">
                    <span>Productos</span>
                    <span className="font-medium tabular-nums text-[var(--text)]">{formatMoney(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Entrega única</span>
                    <span className="font-medium tabular-nums text-[var(--text)]">{Number.isFinite(selectedFee) ? formatMoney(selectedFee) : "—"}</span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border)] pt-2.5 text-base font-semibold text-[var(--text)]">
                    <span>Total</span>
                    <span className="tabular-nums">{formatMoney(total)}</span>
                  </div>
                </div>

                <label className="mt-4 grid gap-1.5 text-xs font-medium text-[var(--color-secondary-text)]">
                  Pago de productos
                  <Select name="paymentMethod">
                    <option value="cash">Efectivo al recibir</option>
                    <option value="qr">QR bancario por local</option>
                  </Select>
                </label>
                <p className="mt-3 rounded-[var(--radius-control)] border border-[rgb(217_119_6_/_0.22)] bg-[var(--color-warning-soft)] p-3 text-xs leading-relaxed text-[var(--color-warning-strong)]">
                  Con QR, cada local tiene su propio cobro de productos y confirmación automática. El delivery se paga por separado a la moto.
                </p>
                <SubmitButton disabled={!canSubmit} />
              </Card>
            </aside>
          </form>
        )}
      </div>
    </main>
  );
}
