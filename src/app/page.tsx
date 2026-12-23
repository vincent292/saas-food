import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Sparkles } from "lucide-react";
import { PartnerLoginButton } from "@/components/auth/PartnerLoginButton";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PublicCustomerAccountButton } from "@/components/customer/PublicCustomerAccountButton";
import { GroupOrderEntry } from "@/components/home/GroupOrderEntry";
import { HomeIllustratedCategories } from "@/components/home/HomeIllustratedCategories";
import { HomeLocationProvider, HomeNearbyRestaurantSection } from "@/components/home/HomeNearbyDirectory";
import { HomePromosCarousel } from "@/components/home/HomePromosCarousel";
import { HomeSearchAutocomplete } from "@/components/home/HomeSearchAutocomplete";
import { HomeWeatherHeroCard } from "@/components/home/HomeWeatherHeroCard";
import { PendingCartNotice } from "@/components/home/PendingCartNotice";
import { restaurantBusinessTypeLabel } from "@/lib/restaurant-directory-options";
import { publicDirectoryService, type PublicDishCard } from "@/lib/services/public-directory.service";
import {
  getFeedWeatherContext,
  selectContextualDishes,
  sortRestaurantsByContext,
} from "@/lib/services/weather-recommendations.service";
import { defaultProductImage } from "@/lib/utils/default-images";
import { formatMoney } from "@/lib/utils/money";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

const CATEGORY_LABELS: Record<string, string> = {
  promos: "Promos",
  pizzas: "Pizzas",
  pollo_frito: "Pollo y Alitas",
  hamburguesas: "Hamburguesas",
  comida_casera: "Almuerzos",
  cafeteria: "Café y Postres",
  bebidas: "Bebidas",
  helados_postres: "Helados y Postres",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; ubicacion?: string; rubro?: string; miYopido?: string; buscar?: string }>;
}) {
  const { q = "", categoria = "", ubicacion = "", rubro = "", miYopido = "", buscar = "" } = await searchParams;
  const hasActiveFilter = Boolean(q || categoria || ubicacion || rubro);
  const miYopidoMode = miYopido === "registro" || miYopido === "register" ? "register" : "login";
  const openMiYopido = miYopido === "login" || miYopido === "ingresar" || miYopido === "registro" || miYopido === "register";

  const activeCity = ubicacion || "Cochabamba";
  const baseDirectoryPromise = publicDirectoryService.getDirectory();
  const directoryPromise = hasActiveFilter
    ? publicDirectoryService.getDirectory({ search: q, category: categoria, city: ubicacion, businessType: rubro })
    : baseDirectoryPromise;
  const weatherContextPromise = getFeedWeatherContext({ city: activeCity });

  const [baseDirectory, directory, weatherContext] = await Promise.all([
    baseDirectoryPromise,
    directoryPromise,
    weatherContextPromise,
  ]);

  const selectedCategoryLabel =
    CATEGORY_LABELS[categoria] ??
    baseDirectory.categoryCards.find((category) => category.value === categoria)?.label ??
    categoria;
  const selectedBusinessTypeLabel = rubro
    ? (baseDirectory.businessTypeCards.find((businessType) => businessType.value === rubro)?.label ??
      restaurantBusinessTypeLabel(rubro))
    : "";

  const contextualRestaurants = sortRestaurantsByContext(directory.restaurants, weatherContext);
  const curatedCravings = selectContextualDishes(directory.dishSuggestions, weatherContext, 4);

  return (
    <main className="public-brand-theme flex-1 bg-[#FAF8F5] text-[#1F1B17]">
      <HomeLocationProvider restaurants={baseDirectory.restaurants}>
        {/* Signature Rounded Midnight Blue Hero — clean solid #12355B, real yopido.shop logo, zero muddy gradients */}
        <section className="relative overflow-hidden rounded-b-[28px] bg-[#12355B] px-4 pb-7 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white shadow-[0_16px_40px_-20px_rgba(18,53,91,0.55)] sm:rounded-b-[40px] sm:px-6 sm:pb-9 lg:px-8 lg:pb-11 lg:pt-4">
          <div className="mx-auto max-w-7xl">
            <header className="flex items-center justify-between gap-2.5 border-b border-white/10 pb-3.5 sm:gap-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
                <Link
                  aria-label="Ir al inicio de yopido.shop"
                  className="flex min-w-0 shrink-0 items-center rounded-xl outline-none transition focus-visible:ring-2 focus-visible:ring-[#C7F000]"
                  href="/"
                >
                  <BrandLogo
                    className="h-7 w-auto max-w-[138px] min-[390px]:h-8 min-[390px]:max-w-[162px] sm:h-9 sm:max-w-none"
                    priority
                    variant="dark"
                  />
                </Link>

                <span className="hidden items-center gap-1.5 rounded-full bg-[#1E446E] px-3 py-1.5 text-xs font-bold text-white/90 sm:inline-flex">
                  <MapPin className="h-3.5 w-3.5 text-[#C7F000]" />
                  <span>{weatherContext.city}</span>
                  {weatherContext.temperatureC !== null ? (
                    <span className="text-[#C7F000]">· {weatherContext.temperatureC}°C</span>
                  ) : null}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                <PartnerLoginButton compact tone="onPrimary" />
                <PublicCustomerAccountButton compact initialMode={miYopidoMode} initialOpen={openMiYopido} />
                <GroupOrderEntry />
              </div>
            </header>

            <div className="mt-5 grid gap-5 lg:mt-7 lg:grid-cols-[minmax(0,1.15fr)_430px] lg:items-center lg:gap-8">
              <div className="min-w-0 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#1E446E] px-3 py-1 text-xs font-bold text-white/90">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#C7F000]" />
                    Pedidos directos · Sin comisiones ocultas
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-[#C7F000] sm:hidden">
                    <MapPin className="h-3 w-3" />
                    {weatherContext.city}
                    {weatherContext.temperatureC !== null ? ` · ${weatherContext.temperatureC}°C` : ""}
                  </span>
                </div>

                <h1 className="max-w-2xl text-[1.7rem] font-extrabold leading-[1.12] tracking-[-0.03em] text-white sm:text-4xl lg:text-[2.65rem]">
                  Pide lo que te provoca hoy en{" "}
                  <span className="text-[#C7F000]">{weatherContext.city}</span>
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                  Menús reales actualizados al instante, promos activas del día y pago fácil con QR o efectivo.
                </p>

                <div className="max-w-2xl pt-0.5">
                  <HomeSearchAutocomplete
                    businessTypes={baseDirectory.businessTypeCards}
                    categories={baseDirectory.categoryCards}
                    dishes={baseDirectory.dishSuggestions}
                    initialLocation={ubicacion}
                    initialOpen={buscar === "1"}
                    initialQuery={q}
                    locations={baseDirectory.locations}
                    restaurants={baseDirectory.restaurants}
                  />
                </div>
              </div>

              {/* Dynamic Weather + Time-of-Day + 3D Clay Illustration Card */}
              <HomeWeatherHeroCard initialContext={weatherContext} />
            </div>
          </div>
        </section>

        {/* Bright, Airy, Organic Consumer Feed */}
        <div className="mx-auto max-w-7xl space-y-9 px-4 py-7 sm:space-y-11 sm:px-6 sm:py-9 lg:px-8">
          <PendingCartNotice />

          {/* 1. Protagonist Promos del Día Carousel (auto-fed by owner-activated promos & announcements) */}
          <HomePromosCarousel
            hasActiveOwnerPromos={directory.hasActiveOwnerPromos}
            promos={directory.dailyPromos}
          />

          {/* 2. Useful 3D Matte-Clay Illustrated Categories Rail */}
          <HomeIllustratedCategories
            activeBusinessType={rubro}
            activeCategory={categoria}
            businessTypes={baseDirectory.businessTypeCards}
            q={q}
            ubicacion={ubicacion}
          />

          {/* 3. Nearby & Context-Ranked Local Merchants */}
          <HomeNearbyRestaurantSection
            directory={contextualRestaurants}
            selectedBusinessTypeLabel={selectedBusinessTypeLabel}
            selectedCategoryLabel={selectedCategoryLabel}
          />

          {/* 4. Compact Curated Cravings (strictly 4 items ranked by time, day & weather — no endless product wall) */}
          {curatedCravings.length ? (
            <section className="space-y-4" id="platos">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-[#12355B]">
                    <Sparkles className="h-3.5 w-3.5 text-[#5b7600]" />
                    Recomendado para este momento
                  </p>
                  <h2 className="mt-0.5 text-xl font-extrabold tracking-[-0.025em] text-[#1F1B17] sm:text-2xl">
                    Antojos de hoy
                  </h2>
                </div>
                <span className="rounded-full bg-[#F8EFE8] px-3 py-1 text-xs font-bold text-[#4B4641]">
                  {weatherContext.badgeText}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
                {curatedCravings.map((dish) => (
                  <CuratedDishCard dish={dish} key={dish.id} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </HomeLocationProvider>
    </main>
  );
}

function isDisplayImage(value?: string | null) {
  if (!value) return false;
  const lowered = value.toLowerCase();
  return (
    (value.startsWith("http") || value.startsWith("/")) &&
    !lowered.includes("imagendefault") &&
    !lowered.includes("defalut")
  );
}

function CuratedDishCard({ dish }: { dish: PublicDishCard }) {
  const hasRealImg = isDisplayImage(dish.imageUrl);
  const hasDiscount = Boolean(dish.compareAtPrice && dish.compareAtPrice > dish.price);

  return (
    <Link
      className="group flex flex-col overflow-hidden rounded-[24px] border border-[#EAE1DA] bg-white shadow-[0_6px_20px_-12px_rgba(18,53,91,0.14)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(18,53,91,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12355B]"
      href={publicRestaurantPath(dish.restaurantSlug)}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8EFE8]">
        <Image
          alt={dish.name}
          className="object-cover transition duration-500 group-hover:scale-[1.04]"
          fill
          sizes="(max-width: 640px) 50vw, 25vw"
          src={hasRealImg ? dish.imageUrl : defaultProductImage}
        />

        {dish.productKind === "promotion" || hasDiscount ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-[#C7F000] px-2.5 py-0.5 text-[11px] font-extrabold text-[#171E00] shadow-xs">
            Promo
          </span>
        ) : dish.productKind === "lunch" ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-[#12355B] px-2.5 py-0.5 text-[11px] font-bold text-[#C7F000] shadow-xs">
            Almuerzo
          </span>
        ) : dish.orderCount > 1 ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#12355B] shadow-xs">
            {dish.orderCount} pedidos
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3 sm:p-4">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold text-[#6B645C]">{dish.restaurantName}</p>
          <h3 className="mt-0.5 line-clamp-2 text-sm font-extrabold leading-snug text-[#1F1B17]">
            {dish.name}
          </h3>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#F2EAE3] pt-2.5">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-sm font-extrabold tabular-nums text-[#12355B] sm:text-base">
              {formatMoney(dish.price)}
            </span>
            {hasDiscount && dish.compareAtPrice ? (
              <span className="text-[11px] font-semibold tabular-nums text-[#8B837B] line-through">
                {formatMoney(dish.compareAtPrice)}
              </span>
            ) : null}
          </div>

          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#C7F000] text-[#12355B] transition group-hover:translate-x-0.5 sm:h-8 sm:w-auto sm:gap-1 sm:px-3 sm:text-xs sm:font-bold">
            <span className="hidden sm:inline">Pedir</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
