"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock3, LocateFixed, MapPin, Search, Store, Utensils, X } from "lucide-react";
import { type FormEvent, type ReactNode, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { PartnerLoginButton } from "@/components/auth/PartnerLoginButton";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PublicCustomerAccountButton } from "@/components/customer/PublicCustomerAccountButton";
import { PublicThemeToggle } from "@/components/public-theme/PublicThemeToggle";
import { readUserLocation, USER_LOCATION_UPDATED_EVENT, writeUserLocation } from "@/lib/client/user-location";
import type { PublicBusinessTypeCard, PublicCategoryCard, PublicDishCard, PublicRestaurantCard } from "@/lib/services/public-directory.service";
import { cn } from "@/lib/utils/cn";
import { defaultProductImage } from "@/lib/utils/default-images";
import { calculateDistanceKm, formatDistance, type GeoPoint } from "@/lib/utils/geo-distance";
import { formatMoney } from "@/lib/utils/money";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

const defaultImage = defaultProductImage;
export const PUBLIC_SEARCH_OPEN_EVENT = "yopido:open-public-search";
type ActivePublicTheme = "light" | "dark";
type SearchRestaurantCard = PublicRestaurantCard & { distanceKm?: number };

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function imageSrc(value?: string | null) {
  return value && (value.startsWith("http") || value.startsWith("/")) ? value : defaultImage;
}

function restaurantDistanceKm(userPosition: GeoPoint | null, card: PublicRestaurantCard) {
  if (!userPosition || typeof card.restaurant.latitude !== "number" || typeof card.restaurant.longitude !== "number") {
    return undefined;
  }

  return calculateDistanceKm(userPosition, {
    latitude: card.restaurant.latitude,
    longitude: card.restaurant.longitude,
  });
}

function compareByDistance(left: SearchRestaurantCard, right: SearchRestaurantCard) {
  if (typeof left.distanceKm === "number" && typeof right.distanceKm === "number" && left.distanceKm !== right.distanceKm) {
    return left.distanceKm - right.distanceKm;
  }
  if (typeof left.distanceKm === "number" && typeof right.distanceKm !== "number") return -1;
  if (typeof left.distanceKm !== "number" && typeof right.distanceKm === "number") return 1;
  return 0;
}

function nearestRestaurantCity(userPosition: GeoPoint, restaurants: PublicRestaurantCard[]) {
  const closest = restaurants
    .filter((card) => typeof card.restaurant.latitude === "number" && typeof card.restaurant.longitude === "number" && card.restaurant.city)
    .map((card) => ({
      city: card.restaurant.city,
      distance: calculateDistanceKm(userPosition, {
        latitude: card.restaurant.latitude ?? 0,
        longitude: card.restaurant.longitude ?? 0,
      }),
    }))
    .sort((left, right) => left.distance - right.distance)[0];

  return closest?.city ?? "";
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

function directoryHref({ query, location, category, businessType }: { query?: string; location?: string; category?: string; businessType?: string }) {
  const params = new URLSearchParams();
  if (query?.trim()) params.set("q", query.trim());
  if (location?.trim()) params.set("ubicacion", location.trim());
  if (category?.trim()) params.set("categoria", category.trim());
  if (businessType?.trim()) params.set("rubro", businessType.trim());
  const queryString = params.toString();
  return queryString ? `/?${queryString}#restaurantes` : "/#restaurantes";
}

export function HomeSearchAutocomplete({
  restaurants,
  dishes,
  businessTypes,
  categories,
  locations,
  initialQuery = "",
  initialLocation = "",
  initialOpen = false,
}: {
  restaurants: PublicRestaurantCard[];
  dishes: PublicDishCard[];
  businessTypes: PublicBusinessTypeCard[];
  categories: PublicCategoryCard[];
  locations: string[];
  initialQuery?: string;
  initialLocation?: string;
  initialOpen?: boolean;
}) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [autoLocationStatus, setAutoLocationStatus] = useState<"idle" | "detecting" | "detected" | "denied" | "unavailable">("idle");
  const [userPosition, setUserPosition] = useState<GeoPoint | null>(null);
  const [detectedCity, setDetectedCity] = useState("");
  const [compactHeaderRoot, setCompactHeaderRoot] = useState<HTMLElement | null>(null);
  const [publicTheme, setPublicTheme] = useState<ActivePublicTheme>("light");
  const [showCompactHeader, setShowCompactHeader] = useState(false);
  const [userChangedLocation, setUserChangedLocation] = useState(Boolean(initialLocation));
  const [isPending, startTransition] = useTransition();
  const deferredQuery = useDeferredValue(query);

  const needle = normalize(deferredQuery);
  const filteredRestaurants = useMemo<SearchRestaurantCard[]>(() => {
    const locationNeedle = normalize(location);
    return restaurants
      .filter((card) => {
        const matchesLocation = !locationNeedle || normalize(card.restaurant.city).includes(locationNeedle);
        const searchable = normalize(`${card.restaurant.name} ${card.restaurant.city} ${card.restaurant.businessType} ${card.primaryCategoryLabel} ${card.categories.join(" ")} ${card.popularProducts.join(" ")}`);
        return matchesLocation && (!needle || searchable.includes(needle));
      })
      .map((card) => ({
        ...card,
        distanceKm: restaurantDistanceKm(userPosition, card),
      }))
      .sort((left, right) => {
        const distanceOrder = compareByDistance(left, right);
        if (distanceOrder !== 0) return distanceOrder;
        return needle ? right.orders30d - left.orders30d : right.visits7d - left.visits7d;
      })
      .slice(0, userPosition ? 8 : needle ? 8 : 4);
  }, [location, needle, restaurants, userPosition]);

  const filteredBusinessTypes = useMemo(() => {
    return businessTypes
      .filter((businessType) => !needle || normalize(`${businessType.label} ${businessType.description} ${businessType.value}`).includes(needle))
      .sort((left, right) => right.count - left.count)
      .slice(0, 8);
  }, [businessTypes, needle]);

  const filteredDishes = useMemo(() => {
    const dishMatches = needle ? dishes.filter((dish) => normalize(`${dish.name} ${dish.description} ${dish.restaurantName}`).includes(needle)) : dishes;
    return dishMatches
      .sort((left, right) => right.orderCount - left.orderCount)
      .slice(0, 10);
  }, [dishes, needle]);

  const filteredCategories = useMemo(() => {
    return categories
      .filter((category) => !needle || normalize(`${category.label} ${category.value} ${category.businessType}`).includes(needle))
      .sort((left, right) => right.count - left.count)
      .slice(0, 10);
  }, [categories, needle]);

  const popularChips = useMemo(() => {
    const dishChips = dishes.slice(0, 4).map((dish) => dish.name);
    const businessTypeChips = businessTypes.slice(0, 4).map((businessType) => businessType.label);
    const categoryChips = categories.slice(0, 5).map((category) => category.label);
    return Array.from(new Set([...dishChips, ...businessTypeChips, ...categoryChips])).slice(0, 8);
  }, [businessTypes, categories, dishes]);

  const hasResults = filteredRestaurants.length > 0 || filteredDishes.length > 0 || filteredBusinessTypes.length > 0 || filteredCategories.length > 0;
  const nearbyStatusLabel =
    autoLocationStatus === "detecting"
      ? "Buscando cerca"
      : autoLocationStatus === "detected"
        ? detectedCity
          ? `Cerca de ${detectedCity}`
          : "GPS activo"
        : autoLocationStatus === "denied"
          ? "Permiso bloqueado"
          : autoLocationStatus === "unavailable"
            ? "GPS no disponible"
            : "Cerca de mi";

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      setCompactHeaderRoot(document.body);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const storedLocation = readUserLocation();
      if (storedLocation) {
        setUserPosition(storedLocation);
        setDetectedCity(nearestRestaurantCity(storedLocation, restaurants));
        setAutoLocationStatus("detected");
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [restaurants]);

  useEffect(() => {
    function handleLocationUpdate(event: Event) {
      const nextLocation = (event as CustomEvent<GeoPoint>).detail;
      if (!isGeoPoint(nextLocation)) return;

      setUserPosition(nextLocation);
      setDetectedCity(nearestRestaurantCity(nextLocation, restaurants));
      setAutoLocationStatus("detected");
    }

    window.addEventListener(USER_LOCATION_UPDATED_EVENT, handleLocationUpdate);
    return () => window.removeEventListener(USER_LOCATION_UPDATED_EVENT, handleLocationUpdate);
  }, [restaurants]);

  const closeSearch = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    window.setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
    }, 420);
  }, [isClosing]);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const syncTheme = () => {
      const nextTheme = document.querySelector(".public-brand-theme")?.getAttribute("data-public-theme") === "dark" ? "dark" : "light";
      setPublicTheme(nextTheme);
    };

    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.body, {
      attributeFilter: ["data-public-theme"],
      attributes: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("public-search-open");
    window.setTimeout(() => searchInputRef.current?.focus(), 120);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeSearch();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove("public-search-open");
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeSearch, isOpen]);

  useEffect(() => {
    let ticking = false;

    function syncCompactHeader() {
      ticking = false;
      setShowCompactHeader(window.scrollY > 120);
    }

    function handleScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(syncCompactHeader);
    }

    syncCompactHeader();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const openSearch = useCallback(() => {
    setIsClosing(false);
    if (!location && !userChangedLocation && autoLocationStatus === "idle") {
      setAutoLocationStatus("geolocation" in navigator ? "detecting" : "unavailable");
    }
    setIsOpen(true);
  }, [autoLocationStatus, location, userChangedLocation]);

  useEffect(() => {
    window.addEventListener(PUBLIC_SEARCH_OPEN_EVENT, openSearch);
    return () => window.removeEventListener(PUBLIC_SEARCH_OPEN_EVENT, openSearch);
  }, [openSearch]);

  const requestUserLocation = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setAutoLocationStatus("unavailable");
      return;
    }

    setAutoLocationStatus("detecting");
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = directoryHref({ query, location });
    setIsOpen(false);
    startTransition(() => router.push(href));
  }

  useEffect(() => {
    if (!isOpen || autoLocationStatus !== "detecting") return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        setUserPosition(nextPosition);
        writeUserLocation(nextPosition);
        setDetectedCity(nearestRestaurantCity(nextPosition, restaurants));
        setAutoLocationStatus("detected");
      },
      (error) => setAutoLocationStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: false, maximumAge: 1000 * 60 * 10, timeout: 4500 },
    );
  }, [autoLocationStatus, isOpen, restaurants]);

  return (
    <div className="relative">
      {compactHeaderRoot
        ? createPortal(
            <div
              className={cn(
                "fixed inset-x-0 top-0 z-[110] isolate border-b border-white/12 bg-[#12355B] px-4 pb-3 pt-[calc(0.45rem+env(safe-area-inset-top))] text-white shadow-[0_18px_55px_rgb(8_36_65_/_0.34)] transition duration-200 lg:hidden",
                showCompactHeader && !isOpen ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0",
              )}
            >
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
                <Link aria-label="Ir al inicio de yopido.shop" className="flex min-w-0 flex-1 items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]" href="/">
                  <BrandLogo className="h-8 w-auto max-w-[126px] min-[390px]:max-w-[148px]" variant="dark" />
                </Link>
                <div className="flex shrink-0 items-center gap-1.5 min-[390px]:gap-2">
                  <button
                    aria-label="Abrir buscador"
                    className="grid h-10 w-10 place-items-center rounded-full bg-[var(--accent)] text-[var(--primary)] shadow-[var(--shadow-glow)] transition hover:bg-[#d9ff22] active:scale-95"
                    onClick={openSearch}
                    type="button"
                  >
                    <Search className="h-5 w-5" />
                  </button>
                  <PartnerLoginButton compact tone="onPrimary" />
                  <PublicCustomerAccountButton compact />
                  <PublicThemeToggle compact tone="onPrimary" />
                </div>
              </div>
            </div>,
            compactHeaderRoot,
          )
        : null}

      <form
        className="rounded-[var(--radius-card)] border border-white/15 bg-white p-1.5 shadow-[var(--shadow-primary)]"
        onSubmit={(event) => {
          event.preventDefault();
          openSearch();
        }}
      >
        <div>
          <label className="flex min-h-11 items-center gap-2.5 rounded-[var(--radius-control)] bg-white pl-3.5 pr-1 text-[var(--text)] transition focus-within:ring-2 focus-within:ring-[var(--primary)]/20">
            <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            <input
              autoComplete="off"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-[var(--muted)]"
              name="q"
              onChange={(event) => setQuery(event.target.value)}
              onFocus={openSearch}
              placeholder="Buscar locales o productos…"
              value={query}
            />
            {query ? (
              <button
                aria-label="Limpiar búsqueda"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[var(--color-surface)] text-[var(--muted)] transition hover:text-[var(--text)]"
                onClick={() => {
                  setQuery("");
                  openSearch();
                }}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
            <button
              aria-label="Abrir buscador"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[#12355B] px-3.5 text-xs font-medium text-white transition hover:bg-[#0B1F36] active:scale-[0.98]"
              onClick={openSearch}
              type="button"
            >
              <span>Buscar</span>
            </button>
          </label>
        </div>
      </form>

      {isOpen && typeof document !== "undefined" ? createPortal(
        <div
          className="public-brand-theme fixed inset-0 z-[100] bg-[rgb(8_23_41_/_0.64)] p-0 text-[var(--color-heading)] backdrop-blur-sm sm:p-6"
          data-public-theme={publicTheme}
          role="dialog"
          aria-modal="true"
          aria-label="Búsqueda de negocios"
        >
          <div
            className={cn(
              "relative mx-auto flex h-dvh w-full flex-col overflow-hidden bg-[var(--color-card)] shadow-[var(--shadow-panel)] sm:h-[min(86dvh,780px)] sm:max-w-5xl sm:rounded-[var(--radius-dialog)] sm:border sm:border-[var(--border)]",
              isClosing ? "search-tv-exit" : "search-tv-enter",
            )}
          >
            <div className="sticky top-0 z-20 border-b border-white/10 bg-[#0B1F36] p-3.5 text-white sm:p-5">
              <div className="flex items-center gap-2.5">
                <form className="min-w-0 flex-1" onSubmit={submitSearch}>
                  <label className="flex min-h-11 items-center gap-2.5 rounded-[var(--radius-control)] border border-white/15 bg-white px-3.5 text-[var(--text)] shadow-xs focus-within:ring-2 focus-within:ring-[#C7F000]">
                    <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                    <input
                      ref={searchInputRef}
                      autoComplete="off"
                      className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-[var(--muted)]"
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Ej: hamburguesas, pizza, farmacia…"
                      value={query}
                    />
                    {query ? (
                      <button aria-label="Limpiar búsqueda" className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--color-surface)] text-[var(--muted)] hover:text-[var(--text)]" onClick={() => setQuery("")} type="button">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </label>
                </form>
                <button
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-control)] border border-white/15 bg-white/10 text-white transition hover:bg-white/15"
                  onClick={closeSearch}
                  type="button"
                  aria-label="Cerrar búsqueda"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] border border-white/15 bg-white/10 px-3 text-xs font-medium text-white">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C7F000]" />
                  <select
                    className="min-w-0 flex-1 bg-transparent outline-none"
                    onChange={(event) => {
                      setUserChangedLocation(true);
                      setLocation(event.target.value);
                    }}
                    value={location}
                  >
                    <option className="text-[#0F172A]" value="">Todas las ciudades</option>
                    {locations.map((item) => (
                      <option className="text-[#0F172A]" key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className={cn(
                    "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-xs font-semibold transition active:scale-[0.98]",
                    autoLocationStatus === "denied" || autoLocationStatus === "unavailable"
                      ? "border border-white/15 bg-white/10 text-white"
                      : "bg-[#C7F000] text-[#0B1F36] hover:bg-[#d4f731]",
                  )}
                  disabled={autoLocationStatus === "detecting"}
                  onClick={requestUserLocation}
                  type="button"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  {nearbyStatusLabel}
                </button>

                <div className="flex flex-1 gap-1.5 overflow-x-auto pb-0.5 lg:justify-end">
                  {popularChips.map((chip) => (
                    <button
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.06] px-2.5 py-1.5 text-xs font-medium text-white/85 transition hover:bg-white/12"
                      key={chip}
                      onClick={() => setQuery(chip)}
                      type="button"
                    >
                      <Clock3 className="h-3 w-3 text-[#C7F000]" />
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-background)] p-4 sm:p-5">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Búsqueda en tiempo real</p>
                  <h2 className="mt-0.5 text-lg font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-xl">
                    {needle ? `Resultados para "${query}"` : userPosition ? "Locales cerca de ti" : "Lo más buscado"}
                  </h2>
                </div>
                <Link
                  className="hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--color-surface)] sm:inline-flex"
                  href={directoryHref({ query, location })}
                  onClick={() => setIsOpen(false)}
                >
                  Ver todos
                </Link>
              </div>

              {isPending ? (
                <SearchSkeleton />
              ) : hasResults ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
                  <div className="grid gap-4">
                    <SearchSection title={userPosition ? "Locales más cercanos" : needle ? "Locales" : "Más visitados"} count={filteredRestaurants.length}>
                      {filteredRestaurants.map((card) => (
                        <Link
                          className="grid grid-cols-[52px_minmax(0,1fr)_24px] items-center gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--text)] transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]"
                          href={publicRestaurantPath(card.restaurant.slug)}
                          key={card.restaurant.id}
                          onClick={() => setIsOpen(false)}
                        >
                          <span className="grid h-13 w-13 place-items-center overflow-hidden rounded-lg bg-[var(--primary)] text-xs font-semibold text-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img alt={card.restaurant.name} className="h-full w-full object-cover" src={imageSrc(card.restaurant.logoUrl || card.restaurant.bannerUrl)} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{card.restaurant.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">
                              {card.primaryCategoryLabel} {card.restaurant.city ? `· ${card.restaurant.city}` : ""}
                            </span>
                            <span className="mt-1 flex flex-wrap gap-1.5">
                              {typeof card.distanceKm === "number" ? (
                                <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                                  <MapPin className="h-3 w-3" />
                                  {formatDistance(card.distanceKm)}
                                </span>
                              ) : null}
                              {card.orders30d ? (
                                <span className="inline-flex rounded bg-[var(--primary-light)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--primary)]">
                                  {card.orders30d} pedidos
                                </span>
                              ) : null}
                            </span>
                          </span>
                          <ArrowRight className="h-4 w-4 text-[var(--muted)]" />
                        </Link>
                      ))}
                    </SearchSection>

                    <SearchSection title={needle ? "Productos" : "Productos más pedidos"} count={filteredDishes.length}>
                      {filteredDishes.map((dish) => (
                        <Link
                          className="grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text)] transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]"
                          href={publicRestaurantPath(dish.restaurantSlug)}
                          key={dish.id}
                          onClick={() => setIsOpen(false)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img alt={dish.name} className="h-16 w-[68px] rounded-md object-cover" src={imageSrc(dish.imageUrl)} />
                          <span className="min-w-0">
                            <span className="block line-clamp-1 text-sm font-semibold">{dish.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{dish.restaurantName}</span>
                            <span className="mt-1.5 inline-flex text-xs font-semibold tabular-nums text-[var(--primary)]">{formatMoney(dish.price)}</span>
                          </span>
                          <span className="grid h-8 w-8 place-items-center rounded-md bg-[var(--primary-light)] text-[var(--primary)]">
                            <ArrowRight className="h-4 w-4" />
                          </span>
                        </Link>
                      ))}
                    </SearchSection>
                  </div>

                  <div className="grid content-start gap-4">
                    <SearchSection title={needle ? "Rubros" : "Rubros sugeridos"} count={filteredBusinessTypes.length}>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {filteredBusinessTypes.map((businessType) => (
                          <Link
                            className={cn(
                              "inline-flex min-w-0 items-center gap-2.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]",
                              businessType.count ? "" : "opacity-60",
                            )}
                            href={directoryHref({ query, location, businessType: businessType.value })}
                            key={businessType.value}
                            onClick={() => setIsOpen(false)}
                          >
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[var(--primary-light)] text-[var(--primary)]">
                              <Store className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate">{businessType.label}</span>
                              <span className="block font-normal text-[var(--muted)]">{businessType.count || "Sin"} locales</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </SearchSection>

                    <SearchSection title={needle ? "Categorías" : "Categorías destacadas"} count={filteredCategories.length}>
                      <div className="grid grid-cols-2 gap-2">
                        {filteredCategories.map((category) => (
                          <Link
                            className={cn(
                              "inline-flex min-w-0 items-center gap-2.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]",
                              category.count ? "" : "opacity-60",
                            )}
                            href={directoryHref({ query, location, category: category.value, businessType: category.businessType })}
                            key={category.value}
                            onClick={() => setIsOpen(false)}
                          >
                            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-[var(--primary-light)] text-[var(--primary)]">
                              {category.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img alt={category.label} className="h-full w-full object-cover" src={imageSrc(category.imageUrl)} />
                              ) : (
                                <Utensils className="h-4 w-4" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate">{category.label}</span>
                              <span className="block font-normal text-[var(--muted)]">{category.count || "Sin"} locales</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </SearchSection>
                  </div>
                </div>
              ) : (
                <div className="grid min-h-[300px] place-items-center rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                  <div>
                    <div className="mx-auto grid h-12 w-12 place-items-center rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
                      <Store className="h-5 w-5" />
                    </div>
                    <p className="mt-4 text-base font-semibold text-[var(--text)]">Sin resultados rápidos</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">Prueba con otro producto, rubro, categoría o ciudad.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

function SearchSection({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="rounded-[1.5rem] bg-[var(--color-card-muted)] p-3 shadow-sm ring-1 ring-[var(--border)] backdrop-blur-sm">
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <p className="text-xs font-black uppercase tracking-[0.14em] text-[var(--muted)]">{title}</p>
        {typeof count === "number" ? <span className="rounded-full bg-[var(--primary-light)] px-2.5 py-1 text-xs font-black text-[var(--primary)]">{count}</span> : null}
      </div>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

function SearchSkeleton() {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
      {Array.from({ length: 2 }).map((_, groupIndex) => (
        <div className="rounded-[1.5rem] bg-[var(--color-card-muted)] p-3 shadow-sm ring-1 ring-[var(--border)] backdrop-blur-sm" key={groupIndex}>
          <div className="mb-3 h-4 w-28 animate-pulse rounded-full bg-[var(--primary-light)]" />
          <div className="grid gap-2">
            {Array.from({ length: groupIndex === 0 ? 5 : 3 }).map((__, index) => (
              <div className="grid grid-cols-[78px_minmax(0,1fr)] gap-3 rounded-[1.25rem] bg-[var(--surface)] p-2 ring-1 ring-[var(--border)]" key={index}>
                <div className="h-20 animate-pulse rounded-[1.15rem] bg-[var(--primary-light)]" />
                <div className="py-2">
                  <div className="h-4 w-40 animate-pulse rounded-full bg-[var(--primary-light)]" />
                  <div className="mt-3 h-3 w-28 animate-pulse rounded-full bg-[var(--color-surface)]" />
                  <div className="mt-4 h-6 w-20 animate-pulse rounded-full bg-[var(--accent-soft)]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
