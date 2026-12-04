"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Beef,
  Briefcase,
  Coffee,
  CupSoda,
  Drumstick,
  House,
  IceCreamBowl,
  LeafyGreen,
  LocateFixed,
  MapPin,
  Pill,
  Pizza,
  Salad,
  Sandwich,
  Shirt,
  ShoppingBag,
  Soup,
  Sparkles,
  Store,
  Utensils,
} from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { readUserLocation, USER_LOCATION_UPDATED_EVENT, writeUserLocation } from "@/lib/client/user-location";
import { businessCatalogLabelTitle } from "@/lib/restaurant-directory-options";
import type { PublicBusinessTypeCard, PublicCategoryCard, PublicRestaurantCard } from "@/lib/services/public-directory.service";
import { cn } from "@/lib/utils/cn";
import { defaultProductImage } from "@/lib/utils/default-images";
import { calculateDistanceKm, formatDistance, type GeoPoint } from "@/lib/utils/geo-distance";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

type LocationStatus = "idle" | "detecting" | "detected" | "denied" | "unavailable";
type NearbyRestaurantCard = PublicRestaurantCard & {
  distanceKm?: number;
  originalIndex: number;
};

type HomeLocationContextValue = {
  closestRestaurant: NearbyRestaurantCard | null;
  requestLocation: () => void;
  status: LocationStatus;
  userLocation: GeoPoint | null;
};

const HomeLocationContext = createContext<HomeLocationContextValue | null>(null);

function useHomeLocation() {
  const context = useContext(HomeLocationContext);
  if (!context) {
    throw new Error("useHomeLocation must be used inside HomeLocationProvider");
  }

  return context;
}

function restaurantDistanceKm(userLocation: GeoPoint | null, card: PublicRestaurantCard) {
  if (!userLocation || typeof card.restaurant.latitude !== "number" || typeof card.restaurant.longitude !== "number") {
    return undefined;
  }

  return calculateDistanceKm(userLocation, {
    latitude: card.restaurant.latitude,
    longitude: card.restaurant.longitude,
  });
}

function rankRestaurantCards(cards: PublicRestaurantCard[], userLocation: GeoPoint | null): NearbyRestaurantCard[] {
  return cards
    .map((card, originalIndex) => ({
      ...card,
      distanceKm: restaurantDistanceKm(userLocation, card),
      originalIndex,
    }))
    .sort((left, right) => {
      if (userLocation) {
        if (typeof left.distanceKm === "number" && typeof right.distanceKm === "number" && left.distanceKm !== right.distanceKm) {
          return left.distanceKm - right.distanceKm;
        }
        if (typeof left.distanceKm === "number" && typeof right.distanceKm !== "number") return -1;
        if (typeof left.distanceKm !== "number" && typeof right.distanceKm === "number") return 1;
      }

      return left.originalIndex - right.originalIndex;
    });
}

function isGeoPoint(value: unknown): value is GeoPoint {
  if (!value || typeof value !== "object") return false;
  const point = value as Partial<GeoPoint>;
  return (
    typeof point.latitude === "number" &&
    typeof point.longitude === "number" &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    point.longitude >= -180 &&
    point.longitude <= 180
  );
}

export function HomeLocationProvider({ children, restaurants }: { children: ReactNode; restaurants: PublicRestaurantCard[] }) {
  const [status, setStatus] = useState<LocationStatus>("idle");
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const autoRequestStarted = useRef(false);

  const requestLocation = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }

    autoRequestStarted.current = true;
    setStatus("detecting");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setUserLocation(nextLocation);
        setStatus("detected");
        writeUserLocation(nextLocation);
      },
      (error) => {
        setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: false, maximumAge: 1000 * 60 * 10, timeout: 6000 },
    );
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const storedLocation = readUserLocation();
      if (storedLocation) {
        setUserLocation(storedLocation);
        setStatus("detected");
        return;
      }

      if (!autoRequestStarted.current) {
        requestLocation();
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [requestLocation]);

  useEffect(() => {
    function handleLocationUpdate(event: Event) {
      const nextLocation = (event as CustomEvent<GeoPoint>).detail;
      if (!isGeoPoint(nextLocation)) return;

      setUserLocation(nextLocation);
      setStatus("detected");
    }

    window.addEventListener(USER_LOCATION_UPDATED_EVENT, handleLocationUpdate);
    return () => window.removeEventListener(USER_LOCATION_UPDATED_EVENT, handleLocationUpdate);
  }, []);

  const closestRestaurant = useMemo(() => {
    return rankRestaurantCards(restaurants, userLocation).find((card) => typeof card.distanceKm === "number") ?? null;
  }, [restaurants, userLocation]);

  const value = useMemo<HomeLocationContextValue>(
    () => ({
      closestRestaurant,
      requestLocation,
      status,
      userLocation,
    }),
    [closestRestaurant, requestLocation, status, userLocation],
  );

  return <HomeLocationContext.Provider value={value}>{children}</HomeLocationContext.Provider>;
}

export function HomeNearbyMobileExplorer({
  businessTypes,
  categories,
  categoria,
  directory,
  q,
  rubro,
  selectedBusinessTypeLabel,
  selectedCategoryLabel,
  ubicacion,
}: {
  businessTypes: PublicBusinessTypeCard[];
  categories: PublicCategoryCard[];
  categoria: string;
  directory: PublicRestaurantCard[];
  q: string;
  rubro: string;
  selectedBusinessTypeLabel: string;
  selectedCategoryLabel: string;
  ubicacion: string;
}) {
  const { userLocation } = useHomeLocation();
  const rankedDirectory = useMemo(() => rankRestaurantCards(directory, userLocation), [directory, userLocation]);
  const title = selectedCategoryLabel || selectedBusinessTypeLabel || (userLocation ? "Más cercanos para pedir" : "Negocios para pedir");
  const resultLabel = rankedDirectory.length === 1 ? "1 negocio" : `${rankedDirectory.length} negocios`;
  const clearHref = ubicacion ? `/?ubicacion=${encodeURIComponent(ubicacion)}#explorar` : "/#explorar";

  return (
    <div className="lg:hidden">
      {businessTypes.length ? (
        <div className="mb-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Explorar</p>
              <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-[var(--text)]">Encuentra tu negocio</h2>
            </div>
            {rubro || categoria || q ? (
              <Link className="shrink-0 rounded-[var(--radius-control)] bg-[var(--primary-light)] px-3 py-1.5 text-xs font-medium text-[var(--primary)]" href={clearHref}>
                Limpiar
              </Link>
            ) : null}
          </div>

          <div className="public-scrollbar -mx-4 mt-3 overflow-x-auto px-4 pb-1">
            <div className="flex snap-x gap-2 pr-4">
              {businessTypes.map((businessType) => {
                const params = new URLSearchParams();
                if (q) params.set("q", q);
                if (ubicacion) params.set("ubicacion", ubicacion);
                params.set("rubro", businessType.value);
                return (
                  <MobileBusinessTypeChip
                    active={rubro === businessType.value}
                    businessType={businessType}
                    href={`/?${params.toString()}#explorar`}
                    key={businessType.value}
                  />
                );
              })}
            </div>
          </div>

          {rubro ? (
            <div className="mt-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text)]">{selectedBusinessTypeLabel || "Rubro seleccionado"}</p>
                  <p className="text-xs text-[var(--muted)]">Elige categoría o mira todos</p>
                </div>
                <Link className="shrink-0 rounded-[var(--radius-control)] bg-[var(--primary)] px-3 py-1.5 text-xs font-medium text-white" href={clearHref}>
                  Todos
                </Link>
              </div>
              {categories.length ? (
                <div className="public-scrollbar -mx-3 mt-3 overflow-x-auto px-3 pb-1">
                  <div className="flex snap-x gap-2 pr-3">
                    {categories.map((category) => {
                      const params = new URLSearchParams();
                      if (q) params.set("q", q);
                      if (ubicacion) params.set("ubicacion", ubicacion);
                      if (category.businessType) params.set("rubro", category.businessType);
                      params.set("categoria", category.value);
                      return (
                        <MobileCategoryChip
                          active={categoria === category.value}
                          category={category}
                          href={`/?${params.toString()}#explorar`}
                          key={category.value}
                        />
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <NearbyLocationPanel className="mb-5" scopedRestaurants={rankedDirectory} />

      <div>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Directorio</p>
            <h3 className="mt-0.5 truncate text-xl font-semibold tracking-[-0.02em] text-[var(--text)]">{title}</h3>
          </div>
          <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium tabular-nums text-[var(--muted)]">
            {resultLabel}
          </span>
        </div>

        {rankedDirectory.length ? (
          <div className="grid gap-2.5">
            {rankedDirectory.map((card) => (
              <MobileRestaurantResult card={card} key={card.restaurant.id} />
            ))}
          </div>
        ) : (
          <Card className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <div className="grid h-10 w-10 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
              <Store className="h-4 w-4" />
            </div>
            <p className="text-sm font-semibold text-[var(--text)]">Sin negocios disponibles ahora</p>
            <p className="max-w-xs text-xs leading-relaxed text-[var(--muted)]">Prueba otro rubro, categoría o búsqueda, o vuelve más tarde.</p>
          </Card>
        )}
      </div>
    </div>
  );
}

export function HomeNearestBranchSpotlight({ restaurants }: { restaurants: PublicRestaurantCard[] }) {
  const { requestLocation, status, userLocation } = useHomeLocation();
  const rankedRestaurants = useMemo(
    () => rankRestaurantCards(restaurants, userLocation).filter((card) => typeof card.distanceKm === "number"),
    [restaurants, userLocation],
  );
  const closest = rankedRestaurants[0];
  const alternatives = rankedRestaurants.slice(1, 3);
  const isLoading = status === "detecting";

  if (status === "idle") {
    return null;
  }

  if (isLoading) {
    return (
      <div
        className="flex items-center gap-3 rounded-[var(--radius-card)] border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-white backdrop-blur-sm"
        aria-live="polite"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#C7F000]/15 text-[#C7F000]">
          <LocateFixed className="h-4 w-4 animate-pulse" />
        </span>
        <span className="min-w-0 flex-1 text-xs font-medium text-white/80">Buscando tu sucursal más cercana…</span>
      </div>
    );
  }

  if (status === "detected" && closest) {
    const imageSrc = isDisplayImage(closest.restaurant.bannerUrl) ? closest.restaurant.bannerUrl : defaultProductImage;

    return (
      <div
        className="overflow-hidden rounded-[var(--radius-card)] border border-white/15 bg-white text-[var(--text)] shadow-[var(--shadow-elevated)]"
        aria-live="polite"
      >
        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_190px]">
          <div className="grid gap-3.5 p-4 sm:grid-cols-[56px_minmax(0,1fr)] sm:p-5">
            <RestaurantLogo card={closest} size="sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
                  <MapPin className="h-3 w-3" />
                  {formatDistance(closest.distanceKm ?? 0)}
                </span>
                <span className="rounded-md bg-[var(--primary-light)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">Más cercana</span>
              </div>
              <h2 className="mt-2 truncate text-lg font-semibold leading-tight text-[var(--text)]">{closest.restaurant.name}</h2>
              <p className="mt-1 line-clamp-1 text-xs text-[var(--muted)]">
                {closest.categories.slice(0, 2).join(" · ") ||
                  closest.popularProducts.slice(0, 2).join(" · ") ||
                  closest.restaurant.city ||
                  `${businessCatalogLabelTitle(closest.restaurant.businessType)} disponible`}
              </p>
              {alternatives.length ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {alternatives.map((card) => (
                    <Link
                      className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--color-surface)] px-2 py-1 text-xs font-medium text-[var(--color-secondary-text)] transition hover:border-[var(--color-border-strong)] hover:text-[var(--primary)]"
                      href={publicRestaurantPath(card.restaurant.slug)}
                      key={card.restaurant.id}
                    >
                      <span className="truncate">{card.restaurant.name}</span>
                      <span className="shrink-0 tabular-nums text-[var(--primary)]">{formatDistance(card.distanceKm ?? 0)}</span>
                    </Link>
                  ))}
                </div>
              ) : null}
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Link
                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--primary)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--primary-dark)]"
                  href={publicRestaurantPath(closest.restaurant.slug)}
                >
                  Pedir en esta sucursal
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--color-surface)]"
                  href="#restaurantes"
                >
                  Ver cercanos
                </Link>
              </div>
            </div>
          </div>
          <Link className="group relative hidden min-h-full overflow-hidden bg-[var(--primary)] lg:block" href={publicRestaurantPath(closest.restaurant.slug)}>
            <Image alt={closest.restaurant.name} className="object-cover transition duration-500 group-hover:scale-105" fill sizes="190px" src={imageSrc} />
            <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.05)_0%,rgb(11_31_54_/_0.42)_100%)]" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-2.5 rounded-[var(--radius-card)] border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-white backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white/10 text-[#C7F000]">
          <MapPin className="h-3.5 w-3.5" />
        </span>
        <p className="truncate text-xs text-white/80">
          <strong className="font-medium text-white">{status === "denied" ? "Ubicación sin permiso" : "Ubicación no activada"}</strong>
          <span className="hidden sm:inline"> · Actívala para ordenar negocios por distancia</span>
        </p>
      </div>
      <button
        className="inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[#C7F000] px-3 text-xs font-semibold text-[#0B1F36] transition hover:bg-[#d4f731] active:scale-[0.98]"
        onClick={requestLocation}
        type="button"
      >
        <LocateFixed className="h-3.5 w-3.5" />
        Activar ubicación
      </button>
    </div>
  );
}

export function HomeNearbyHighlights({ restaurants }: { restaurants: PublicRestaurantCard[] }) {
  const { userLocation } = useHomeLocation();
  const rankedRestaurants = useMemo(() => rankRestaurantCards(restaurants, userLocation).slice(0, 3), [restaurants, userLocation]);

  if (!rankedRestaurants.length) return null;

  return (
    <section className="hidden gap-3 lg:grid lg:grid-cols-3">
      {rankedRestaurants.map((card, index) => (
        <Link
          className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          href={publicRestaurantPath(card.restaurant.slug)}
          key={card.restaurant.id}
        >
          <RestaurantLogo card={card} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[var(--text)]">{card.restaurant.name}</span>
            <span className="block truncate text-xs text-[var(--muted)]">
              {card.isTemporarilyClosed
                ? "Cerrado temporalmente"
                : card.categories.slice(0, 2).join(" · ") || card.restaurant.city || `${businessCatalogLabelTitle(card.restaurant.businessType)} disponible`}
            </span>
          </span>
          <span
            className={cn(
              "inline-flex min-h-7 min-w-7 items-center justify-center rounded-md px-2 text-xs font-semibold tabular-nums",
              card.isTemporarilyClosed
                ? "bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]"
                : "bg-[var(--accent-soft)] text-[var(--accent-ink)]",
            )}
          >
            {card.isTemporarilyClosed ? <AlertTriangle className="h-3.5 w-3.5" /> : typeof card.distanceKm === "number" ? formatDistance(card.distanceKm) : `#${index + 1}`}
          </span>
        </Link>
      ))}
    </section>
  );
}

export function HomeNearbyRestaurantSection({
  directory,
  selectedBusinessTypeLabel,
  selectedCategoryLabel,
}: {
  directory: PublicRestaurantCard[];
  selectedBusinessTypeLabel: string;
  selectedCategoryLabel: string;
}) {
  const { userLocation } = useHomeLocation();
  const rankedDirectory = useMemo(() => rankRestaurantCards(directory, userLocation), [directory, userLocation]);
  const title = selectedCategoryLabel
    ? `Negocios de ${selectedCategoryLabel}`
    : selectedBusinessTypeLabel
      ? selectedBusinessTypeLabel
      : userLocation
        ? "Negocios más cercanos para pedir"
        : "Negocios para pedir";

  return (
    <section className="hidden space-y-4 lg:block" id="restaurantes">
      <div className="flex items-end justify-between gap-4">
        <SectionHeader eyebrow="Directorio" title={title} />
        <NearbyLocationButton />
      </div>
      <NearbyLocationPanel scopedRestaurants={rankedDirectory} />
      {rankedDirectory.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {rankedDirectory.map((card) => (
            <RestaurantCard card={card} key={card.restaurant.id} />
          ))}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center gap-2 py-10 text-center">
          <div className="grid h-10 w-10 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
            <Store className="h-4 w-4" />
          </div>
          <p className="text-sm font-semibold text-[var(--text)]">Sin negocios publicados en el directorio</p>
          <p className="max-w-md text-xs leading-relaxed text-[var(--muted)]">
            Prueba con otra búsqueda, rubro o categoría, o habilita la visibilidad pública desde el panel administrativo.
          </p>
        </Card>
      )}
    </section>
  );
}

function NearbyLocationButton() {
  const { requestLocation, status } = useHomeLocation();
  const disabled = status === "detecting";

  return (
    <button
      className={cn(
        "inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-xs font-medium shadow-[var(--shadow-card)] transition duration-150 active:scale-[0.98]",
        status === "detected"
          ? "border-[var(--color-primary-100)] bg-[var(--primary-light)] text-[var(--primary)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]",
        disabled && "cursor-wait opacity-70",
      )}
      disabled={disabled}
      onClick={requestLocation}
      type="button"
    >
      <LocateFixed className={cn("h-3.5 w-3.5 text-[var(--primary)]", disabled && "animate-pulse")} />
      {disabled ? "Buscando…" : status === "detected" ? "Actualizar ubicación" : "Ordenar por cercanía"}
    </button>
  );
}

function NearbyLocationPanel({ className, scopedRestaurants }: { className?: string; scopedRestaurants: NearbyRestaurantCard[] }) {
  const { closestRestaurant, status } = useHomeLocation();
  const scopedClosest = scopedRestaurants.find((card) => typeof card.distanceKm === "number") ?? closestRestaurant;

  // Avoid duplicating location status errors already shown cleanly in the hero bar.
  if (status !== "detected" || !scopedClosest || typeof scopedClosest.distanceKm !== "number") {
    return null;
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--color-primary-100)] bg-[var(--primary-light)]/60 p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--primary)] text-[#C7F000]">
          <MapPin className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--primary)]">Sucursal más cercana</span>
          <span className="mt-0.5 block truncate text-sm font-semibold text-[var(--text)]">{scopedClosest.restaurant.name}</span>
          <span className="block truncate text-xs text-[var(--muted)]">
            {formatDistance(scopedClosest.distanceKm)}
            {scopedClosest.restaurant.city ? ` de tu ubicación · ${scopedClosest.restaurant.city}` : " de tu ubicación"}
          </span>
        </span>
      </div>
      <Link
        className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--primary)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--primary-dark)]"
        href={publicRestaurantPath(scopedClosest.restaurant.slug)}
      >
        Pedir aquí
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

function SectionHeader({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">{eyebrow}</p>
      <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-2xl">{title}</h2>
    </div>
  );
}

function DistancePill({ distanceKm, variant = "card" }: { distanceKm?: number; variant?: "card" | "mini" }) {
  if (typeof distanceKm !== "number") return null;

  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-md font-medium tabular-nums",
        variant === "card" && "bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent-ink)]",
        variant === "mini" && "bg-[var(--primary-light)] px-2 py-0.5 text-[11px] text-[var(--primary)]",
      )}
    >
      <MapPin className="h-3 w-3 shrink-0" />
      {formatDistance(distanceKm)}
    </span>
  );
}

function MobileBusinessTypeChip({ active, businessType, href }: { active: boolean; businessType: PublicBusinessTypeCard; href: string }) {
  return (
    <Link
      className={cn(
        "flex min-h-10 shrink-0 snap-start items-center gap-2 rounded-[var(--radius-control)] border px-3 text-xs font-medium shadow-[var(--shadow-card)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
        active ? "border-[var(--primary)] bg-[var(--primary)] text-white" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]",
      )}
      href={href}
    >
      <span className={cn("grid h-6 w-6 place-items-center rounded-md", active ? "bg-white/15 text-[#C7F000]" : "bg-[var(--color-surface)]", !active && businessTypeIconTone(businessType.value))}>
        <BusinessTypeIcon value={businessType.value} />
      </span>
      <span>{businessType.label}</span>
    </Link>
  );
}

function MobileCategoryChip({ active, category, href }: { active: boolean; category: { value: string; label: string; count: number }; href: string }) {
  return (
    <Link
      className={cn(
        "flex min-h-9 shrink-0 snap-start items-center gap-2 rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
        active ? "border-[var(--primary)] bg-[var(--primary)] text-white" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]",
      )}
      href={href}
    >
      <span className={cn("grid h-6 w-6 place-items-center rounded-md", active ? "bg-white/15 text-[#C7F000]" : categoryIconTone(category.value, category.label))}>
        <CategoryIcon label={category.label} value={category.value} />
      </span>
      <span>{category.label}</span>
      <span className={cn("text-[11px] tabular-nums", active ? "text-white/75" : "text-[var(--muted)]")}>{category.count}</span>
    </Link>
  );
}

function MobileRestaurantResult({ card }: { card: NearbyRestaurantCard }) {
  return (
    <Link
      className="grid grid-cols-[52px_minmax(0,1fr)_32px] items-center gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-card)] transition hover:border-[var(--color-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
      href={publicRestaurantPath(card.restaurant.slug)}
    >
      <RestaurantLogo card={card} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-[var(--text)]">{card.restaurant.name}</span>
        <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">
          {card.isTemporarilyClosed
            ? "Cerrado temporalmente"
            : card.categories.slice(0, 2).join(" · ") || card.restaurant.city || `${businessCatalogLabelTitle(card.restaurant.businessType)} disponible`}
        </span>
        {typeof card.distanceKm === "number" ? (
          <span className="mt-1 block">
            <DistancePill distanceKm={card.distanceKm} variant="mini" />
          </span>
        ) : null}
      </span>
      <span className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] bg-[var(--primary-light)] text-[var(--primary)]">
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

function RestaurantCard({ card }: { card: NearbyRestaurantCard }) {
  const imageSrc = isDisplayImage(card.restaurant.bannerUrl) ? card.restaurant.bannerUrl : defaultProductImage;
  const locationLabel = [card.restaurant.city, card.primaryCategoryLabel || businessCatalogLabelTitle(card.restaurant.businessType)].filter(Boolean).join(" · ");
  const highlights = card.categories.slice(0, 3);

  return (
    <Link
      aria-label={`Ver ${businessCatalogLabelTitle(card.restaurant.businessType).toLowerCase()} de ${card.restaurant.name}`}
      className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
      href={publicRestaurantPath(card.restaurant.slug)}
    >
      <div className="relative h-36 overflow-hidden bg-[#0B1F36]">
        <Image
          alt=""
          aria-hidden="true"
          className="object-cover transition duration-300 ease-out group-hover:scale-[1.03]"
          fill
          sizes="(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          src={imageSrc}
        />
        <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.1)_0%,rgb(11_31_54_/_0.78)_100%)]" />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          {card.currentAnnouncement ? (
            <span
              className={cn(
                "inline-flex max-w-[70%] items-center gap-1.5 truncate rounded-md px-2 py-0.5 text-xs font-medium backdrop-blur-sm",
                card.isTemporarilyClosed ? "bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]" : "bg-black/45 text-white",
              )}
            >
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{card.isTemporarilyClosed ? "Cerrado hoy" : card.currentAnnouncement.title}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-100 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Abierto
            </span>
          )}
          {typeof card.distanceKm === "number" ? (
            <span className="rounded-md bg-black/45 px-2 py-0.5 text-xs font-medium tabular-nums text-white backdrop-blur-sm">
              {formatDistance(card.distanceKm)}
            </span>
          ) : null}
        </div>

        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-xs font-semibold text-[var(--primary)] shadow-xs">
            {isDisplayImage(card.restaurant.logoUrl) ? (
              <Image alt="" aria-hidden="true" className="h-full w-full object-cover" height={40} src={card.restaurant.logoUrl} width={40} />
            ) : (
              <span aria-hidden="true">{initials(card.restaurant.name) || <Store className="h-4 w-4" />}</span>
            )}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold leading-tight text-white">{card.restaurant.name}</h3>
            <span className="mt-0.5 block truncate text-xs text-white/75">{locationLabel || card.restaurant.address}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        {highlights.length ? (
          <div className="flex flex-wrap gap-1.5">
            {highlights.map((category) => (
              <span className="rounded-md border border-[var(--border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-secondary-text)]" key={category}>
                {category}
              </span>
            ))}
          </div>
        ) : (
          <p className="truncate text-xs text-[var(--muted)]">
            {card.popularProducts.length ? `Popular: ${card.popularProducts.slice(0, 2).join(", ")}` : "Catálogo listo para pedir"}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs">
          <span className="font-medium text-[var(--muted)]">Ver catálogo</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] transition group-hover:translate-x-0.5">
            Abrir
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function RestaurantLogo({ card, size = "md" }: { card: PublicRestaurantCard; size?: "sm" | "md" }) {
  const isImage = isDisplayImage(card.restaurant.logoUrl);
  const className = size === "sm" ? "h-12 w-12 rounded-lg" : "h-16 w-16 rounded-xl";
  const textLogo = initials(card.restaurant.name);

  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-[var(--primary)] text-sm font-semibold text-[var(--color-on-primary)] ring-1 ring-[var(--border)]", className)}>
      {isImage ? <Image alt={card.restaurant.name} className="h-full w-full object-cover" height={64} src={card.restaurant.logoUrl} width={64} /> : <span aria-hidden="true">{textLogo || <Store className="h-4 w-4" />}</span>}
    </span>
  );
}

function isImageSrc(value?: string | null) {
  return Boolean(value && (value.startsWith("http") || value.startsWith("/")));
}

function isDisplayImage(value?: string | null) {
  return Boolean(value && isImageSrc(value) && !value.includes("imagendefault"));
}

function initials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function businessTypeIconTone(value: string) {
  if (value === "food") return "text-amber-700";
  if (value === "fashion" || value === "footwear") return "text-fuchsia-700";
  if (value === "pharmacy") return "text-emerald-700";
  if (value === "market") return "text-lime-700";
  if (value === "beauty") return "text-rose-700";
  if (value === "home") return "text-orange-700";
  if (value === "electronics") return "text-sky-700";
  if (value === "services") return "text-indigo-700";
  return "text-[var(--primary)]";
}

function BusinessTypeIcon({ value }: { value: string }) {
  const className = "h-7 w-7";

  if (value === "food") return <Utensils className={className} />;
  if (value === "fashion") return <Shirt className={className} />;
  if (value === "footwear") return <ShoppingBag className={className} />;
  if (value === "pharmacy") return <Pill className={className} />;
  if (value === "market") return <Store className={className} />;
  if (value === "beauty") return <Sparkles className={className} />;
  if (value === "home") return <House className={className} />;
  if (value === "electronics") return <Store className={className} />;
  if (value === "services") return <Briefcase className={className} />;
  return <Store className={className} />;
}

function categoryIconTone(value: string, label: string) {
  const text = `${value} ${label}`.toLowerCase();

  if (text.includes("hamb") || text.includes("burger") || text.includes("carne")) return "bg-amber-100 text-amber-700";
  if (text.includes("pizza")) return "bg-orange-100 text-orange-700";
  if (text.includes("sushi") || text.includes("japon")) return "bg-rose-100 text-rose-700";
  if (text.includes("beb") || text.includes("refresco") || text.includes("drink")) return "bg-sky-100 text-sky-700";
  if (text.includes("post") || text.includes("dulce") || text.includes("helad")) return "bg-pink-100 text-pink-700";
  if (text.includes("ensal") || text.includes("salud") || text.includes("vegan")) return "bg-emerald-100 text-emerald-700";
  if (text.includes("pollo")) return "bg-yellow-100 text-yellow-700";
  if (text.includes("cafe") || text.includes("coffee")) return "bg-stone-100 text-stone-700";
  if (text.includes("sand") || text.includes("combo")) return "bg-cyan-100 text-cyan-700";
  if (text.includes("ropa") || text.includes("lenceria") || text.includes("accesorio")) return "bg-fuchsia-100 text-fuchsia-700";
  if (text.includes("zapato") || text.includes("zapatilla") || text.includes("sandalia") || text.includes("bota")) return "bg-violet-100 text-violet-700";
  if (text.includes("farm") || text.includes("dermo") || text.includes("suplement") || text.includes("orto")) return "bg-emerald-100 text-emerald-700";
  if (text.includes("super") || text.includes("market") || text.includes("panader") || text.includes("fruta")) return "bg-lime-100 text-lime-700";
  if (text.includes("belleza") || text.includes("barber") || text.includes("maquill") || text.includes("skin") || text.includes("perfume")) return "bg-rose-100 text-rose-700";
  if (text.includes("hogar") || text.includes("mueble") || text.includes("decor") || text.includes("ferreter")) return "bg-orange-100 text-orange-700";
  if (text.includes("celular") || text.includes("comput") || text.includes("tech") || text.includes("gaming")) return "bg-sky-100 text-sky-700";
  if (text.includes("lavander") || text.includes("imprent") || text.includes("papeler") || text.includes("mensaj")) return "bg-indigo-100 text-indigo-700";

  return "bg-lime-100 text-[var(--primary)]";
}

function CategoryIcon({ value, label }: { value: string; label: string }) {
  const text = `${value} ${label}`.toLowerCase();
  const className = "h-7 w-7";

  if (text.includes("hamb") || text.includes("burger") || text.includes("carne")) return <Beef className={className} />;
  if (text.includes("pizza")) return <Pizza className={className} />;
  if (text.includes("sushi") || text.includes("japon")) return <Soup className={className} />;
  if (text.includes("beb") || text.includes("refresco") || text.includes("drink")) return <CupSoda className={className} />;
  if (text.includes("post") || text.includes("dulce") || text.includes("helad")) return <IceCreamBowl className={className} />;
  if (text.includes("ensal")) return <Salad className={className} />;
  if (text.includes("salud") || text.includes("vegan")) return <LeafyGreen className={className} />;
  if (text.includes("pollo")) return <Drumstick className={className} />;
  if (text.includes("cafe") || text.includes("coffee")) return <Coffee className={className} />;
  if (text.includes("sand") || text.includes("combo")) return <Sandwich className={className} />;
  if (text.includes("sopa")) return <Soup className={className} />;
  if (text.includes("ropa") || text.includes("lenceria")) return <Shirt className={className} />;
  if (text.includes("accesorio") || text.includes("bolso") || text.includes("mochila")) return <ShoppingBag className={className} />;
  if (text.includes("zapato") || text.includes("zapatilla") || text.includes("sandalia") || text.includes("bota")) return <ShoppingBag className={className} />;
  if (text.includes("farm") || text.includes("dermo") || text.includes("suplement") || text.includes("orto")) return <Pill className={className} />;
  if (text.includes("super") || text.includes("market") || text.includes("panader") || text.includes("fruta")) return <Store className={className} />;
  if (text.includes("belleza") || text.includes("barber") || text.includes("maquill") || text.includes("skin") || text.includes("perfume")) return <Sparkles className={className} />;
  if (text.includes("hogar") || text.includes("mueble") || text.includes("decor") || text.includes("ferreter")) return <House className={className} />;
  if (text.includes("celular") || text.includes("comput") || text.includes("tech") || text.includes("gaming")) return <Store className={className} />;
  if (text.includes("lavander") || text.includes("imprent") || text.includes("papeler") || text.includes("mensaj")) return <Briefcase className={className} />;

  return <Utensils className={className} />;
}
