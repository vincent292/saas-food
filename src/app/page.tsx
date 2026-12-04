import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Beef,
  Briefcase,
  Coffee,
  CupSoda,
  Drumstick,
  Flame,
  House,
  IceCreamBowl,
  LeafyGreen,
  Pill,
  Pizza,
  Salad,
  Sandwich,
  Shirt,
  ShoppingBag,
  Soup,
  Sparkles,
  Store,
  Smartphone,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { PartnerLoginButton } from "@/components/auth/PartnerLoginButton";
import { PublicCustomerAccountButton } from "@/components/customer/PublicCustomerAccountButton";
import {
  HomeLocationProvider,
  HomeNearbyHighlights,
  HomeNearbyMobileExplorer,
  HomeNearbyRestaurantSection,
  HomeNearestBranchSpotlight,
} from "@/components/home/HomeNearbyDirectory";
import { HomeSearchAutocomplete } from "@/components/home/HomeSearchAutocomplete";
import { PendingCartNotice } from "@/components/home/PendingCartNotice";
import { GroupOrderEntry } from "@/components/home/GroupOrderEntry";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  businessCatalogLabelTitle,
  restaurantBusinessTypeLabel,
} from "@/lib/restaurant-directory-options";
import {
  publicDirectoryService,
  type PublicBusinessTypeCard,
  type PublicDishCard,
  type PublicRestaurantCard,
} from "@/lib/services/public-directory.service";
import { cn } from "@/lib/utils/cn";
import { defaultProductImage } from "@/lib/utils/default-images";
import { formatMoney } from "@/lib/utils/money";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; ubicacion?: string; rubro?: string; miYopido?: string; buscar?: string }>;
}) {
  const { q = "", categoria = "", ubicacion = "", rubro = "", miYopido = "", buscar = "" } = await searchParams;
  const hasActiveFilter = Boolean(q || categoria || ubicacion || rubro);
  const miYopidoMode = miYopido === "registro" || miYopido === "register" ? "register" : "login";
  const openMiYopido = miYopido === "login" || miYopido === "ingresar" || miYopido === "registro" || miYopido === "register";
  const baseDirectoryPromise = publicDirectoryService.getDirectory();
  const directoryPromise = hasActiveFilter
    ? publicDirectoryService.getDirectory({ search: q, category: categoria, city: ubicacion, businessType: rubro })
    : baseDirectoryPromise;
  const [baseDirectory, directory] = await Promise.all([baseDirectoryPromise, directoryPromise]);
  const heroRestaurants = baseDirectory.mostVisited.length ? baseDirectory.mostVisited : baseDirectory.restaurants.slice(0, 6);
  const selectedCategoryLabel = baseDirectory.categoryCards.find((category) => category.value === categoria)?.label ?? categoria;
  const selectedBusinessTypeLabel = rubro
    ? (baseDirectory.businessTypeCards.find((businessType) => businessType.value === rubro)?.label ?? restaurantBusinessTypeLabel(rubro))
    : "";
  const featuredRestaurant = heroRestaurants[0];
  const featuredDish = baseDirectory.mostOrderedDishes[0] ?? baseDirectory.dishSuggestions[0];
  const featuredBusinessType = baseDirectory.businessTypeCards[0];
  const featuredHeroHref = featuredRestaurant ? publicRestaurantPath(featuredRestaurant.restaurant.slug) : "#restaurantes";
  const featuredHeroImage =
    featuredRestaurant && isDisplayImage(featuredRestaurant.restaurant.bannerUrl) ? featuredRestaurant.restaurant.bannerUrl : defaultProductImage;
  const featuredHeroTitle = featuredRestaurant?.restaurant.name ?? featuredBusinessType?.label ?? "Descubre comercios locales";
  const featuredHeroSubtitle = featuredRestaurant
    ? featuredRestaurant.currentAnnouncement?.title ||
      featuredRestaurant.popularProducts.slice(0, 2).join(" · ") ||
      featuredRestaurant.categories.slice(0, 2).join(" · ") ||
      featuredRestaurant.restaurant.city ||
      businessCatalogLabelTitle(featuredRestaurant.restaurant.businessType)
    : featuredBusinessType
      ? `${featuredBusinessType.count} opciones activas para explorar y pedir directo.`
      : "Catálogos actualizados, pedidos directos a cocina y pago con QR o efectivo.";

  return (
    <main className="public-brand-theme flex-1 bg-[var(--color-background)] text-[var(--color-heading)]">
      <HomeLocationProvider restaurants={baseDirectory.restaurants}>
        {/* Architectural Midnight Blue Hero */}
        <section className="relative overflow-hidden bg-[#0B1F36] px-4 pb-6 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white sm:px-6 sm:pb-8 lg:px-8 lg:pb-12 lg:pt-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_86%_8%,rgb(199_240_0_/_0.12)_0%,transparent_42%),radial-gradient(circle_at_12%_95%,rgb(39_87_127_/_0.32)_0%,transparent_48%)]"
          />
          <div className="relative z-10 mx-auto max-w-7xl">
            <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5 sm:gap-4">
              <Link
                aria-label="Ir al inicio de yopido.shop"
                className="flex min-w-0 max-w-[146px] items-center rounded-lg outline-none transition focus-visible:ring-2 focus-visible:ring-[#C7F000] min-[390px]:max-w-[168px] sm:max-w-none"
                href="/"
              >
                <BrandLogo className="h-7 w-auto max-w-[146px] min-[390px]:h-8 min-[390px]:max-w-[168px] sm:h-9 sm:max-w-none" priority variant="dark" />
              </Link>
              <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                <PartnerLoginButton compact tone="onPrimary" />
                <PublicCustomerAccountButton compact initialMode={miYopidoMode} initialOpen={openMiYopido} />
                <GroupOrderEntry />
              </div>
            </header>

            <div className="mt-5 sm:mt-6 lg:mt-8">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_380px] lg:items-center">
                <div className="min-w-0 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/85">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C7F000]" />
                    Pedidos directos · Sin intermediarios
                  </div>
                  <h1 className="max-w-2xl text-2xl font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-3xl lg:text-[2.5rem]">
                    {featuredRestaurant ? `Pide en ${featuredRestaurant.restaurant.name} y más locales cercanos` : "Catálogos locales listos para pedir en segundos"}
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">{featuredHeroSubtitle}</p>

                  <div className="max-w-2xl pt-1">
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

                  <div className="max-w-2xl">
                    <HomeNearestBranchSpotlight restaurants={baseDirectory.restaurants} />
                  </div>
                </div>

                {/* Desktop Architectural Feature Card */}
                <Link
                  className="group relative hidden overflow-hidden rounded-[var(--radius-dialog)] border border-white/12 bg-white/[0.06] p-4 text-white backdrop-blur-sm transition duration-200 hover:border-white/22 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C7F000] lg:flex lg:flex-col lg:justify-between"
                  href={featuredHeroHref}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-card)] bg-[#12355B]">
                    <Image
                      alt={featuredHeroTitle}
                      className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      fill
                      priority
                      sizes="380px"
                      src={featuredHeroImage}
                    />
                    <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.05)_0%,rgb(11_31_54_/_0.58)_100%)]" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-[#0B1F36]/80 px-2.5 py-1 text-xs font-medium text-[#C7F000] backdrop-blur-sm">
                      <Sparkles className="h-3.5 w-3.5" />
                      {featuredRestaurant ? "Destacado hoy" : "yopido.shop"}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold tracking-[-0.015em] text-white">{featuredHeroTitle}</p>
                        <p className="mt-0.5 truncate text-xs text-white/70">
                          {featuredRestaurant?.restaurant.city || featuredBusinessType?.label || "Pedidos online, mesa QR y delivery"}
                        </p>
                      </div>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#C7F000] text-[#0B1F36] transition group-hover:translate-x-0.5">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs">
                      <div className="rounded-lg bg-white/[0.05] px-2.5 py-2">
                        <span className="block text-[11px] text-white/60">Rubro</span>
                        <span className="mt-0.5 block truncate font-medium text-white">{featuredBusinessType?.label ?? "Comercios activos"}</span>
                      </div>
                      <div className="rounded-lg bg-white/[0.05] px-2.5 py-2">
                        <span className="block text-[11px] text-white/60">Destacado</span>
                        <span className="mt-0.5 block truncate font-medium text-white">{featuredDish?.name ?? "Menús en vivo"}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </div>

              <div className="mt-5 lg:hidden">
                <MobileHeroCarousel restaurants={heroRestaurants.slice(0, 3)} />
              </div>
            </div>
          </div>
        </section>

        {/* Main Marketplace Content */}
        <div className="mx-auto max-w-7xl space-y-10 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
          <PendingCartNotice />

          <section id="explorar">
            <HomeNearbyMobileExplorer
              businessTypes={baseDirectory.businessTypeCards}
              categories={rubro ? directory.categoryCards : []}
              categoria={categoria}
              directory={directory.restaurants}
              q={q}
              rubro={rubro}
              selectedBusinessTypeLabel={selectedBusinessTypeLabel}
              selectedCategoryLabel={selectedCategoryLabel}
              ubicacion={ubicacion}
            />

            {baseDirectory.businessTypeCards.length ? (
              <div className="hidden lg:block">
                <div className="flex items-end justify-between gap-3">
                  <SectionHeader eyebrow="Rubros" title="Explora por tipo de negocio" />
                  <Link
                    className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--primary)] transition hover:bg-[var(--primary-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    href={ubicacion ? `/?ubicacion=${encodeURIComponent(ubicacion)}` : "/"}
                  >
                    Ver todos
                  </Link>
                </div>
                <div className="mt-4 grid gap-3 lg:grid-cols-4">
                  {baseDirectory.businessTypeCards.map((businessType) => {
                    const params = new URLSearchParams();
                    if (q) params.set("q", q);
                    if (ubicacion) params.set("ubicacion", ubicacion);
                    params.set("rubro", businessType.value);
                    return (
                      <BusinessTypeCard
                        active={rubro === businessType.value}
                        businessType={businessType}
                        href={`/?${params.toString()}#explorar`}
                        key={businessType.value}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}
          </section>

          {rubro && directory.categoryCards.length ? (
            <section className="hidden lg:block">
              <div className="flex items-end justify-between gap-3">
                <SectionHeader
                  eyebrow="Categorías"
                  title={selectedBusinessTypeLabel ? `Categorías en ${selectedBusinessTypeLabel}` : "Explora por categorías"}
                />
                <Link
                  className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--primary)] transition hover:bg-[var(--primary-light)]"
                  href={ubicacion ? `/?ubicacion=${encodeURIComponent(ubicacion)}#explorar` : "/#explorar"}
                >
                  Ver rubros
                </Link>
              </div>
              <div className="mt-4 grid gap-3 lg:grid-cols-6">
                {directory.categoryCards.map((category) => {
                  const params = new URLSearchParams();
                  if (q) params.set("q", q);
                  if (ubicacion) params.set("ubicacion", ubicacion);
                  if (category.businessType) params.set("rubro", category.businessType);
                  params.set("categoria", category.value);
                  return (
                    <CategoryImageCard
                      active={categoria === category.value}
                      category={category}
                      href={`/?${params.toString()}#restaurantes`}
                      key={category.value}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          <HomeNearbyHighlights restaurants={directory.restaurants} />

          <HomeNearbyRestaurantSection
            directory={directory.restaurants}
            selectedBusinessTypeLabel={selectedBusinessTypeLabel}
            selectedCategoryLabel={selectedCategoryLabel}
          />

          <section className="grid gap-5 lg:grid-cols-2">
            <RankingPanel
              cards={directory.mostVisited}
              icon={<TrendingUp className="h-4 w-4" />}
              metric="visitas esta semana"
              title="Más visitados"
              value={(card) => card.visits7d}
            />
            <RankingPanel
              cards={directory.mostOrderedRestaurants}
              icon={<Flame className="h-4 w-4" />}
              metric="pedidos en 30 días"
              title="Más pedidos"
              value={(card) => card.orders30d}
            />
          </section>

          <section className="space-y-4" id="platos">
            <SectionHeader eyebrow="Productos" title="Productos más pedidos" />
            {directory.mostOrderedDishes.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {directory.mostOrderedDishes.map((dish) => (
                  <DishCard dish={dish} key={dish.id} />
                ))}
              </div>
            ) : (
              <Card className="flex flex-col items-center justify-center gap-2 py-9 text-center">
                <div className="grid h-10 w-10 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
                  <Utensils className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold text-[var(--text)]">Aún no hay productos con pedidos registrados</p>
                <p className="max-w-sm text-xs leading-relaxed text-[var(--muted)]">
                  Cuando los comercios publiquen su catálogo y reciban órdenes, los platos favoritos aparecerán aquí.
                </p>
              </Card>
            )}
          </section>
        </div>
      </HomeLocationProvider>
    </main>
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

function CategoryImageCard({
  active,
  href,
  category,
}: {
  active: boolean;
  href: string;
  category: { value: string; label: string; imageUrl: string; count: number };
}) {
  return (
    <Link
      className={cn(
        "group flex min-h-24 flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border bg-[var(--surface)] p-3 text-center shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
        active ? "border-[var(--primary)] bg-[var(--primary-light)]" : "border-[var(--border)]",
      )}
      href={href}
    >
      <div
        className={cn(
          "grid h-11 w-11 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] transition",
          categoryIconTone(category.value, category.label),
          active && "border-[var(--primary)] bg-[var(--primary)] text-white",
        )}
      >
        <CategoryIcon label={category.label} value={category.value} />
      </div>
      <span className="line-clamp-2 block w-full text-balance text-xs font-semibold leading-snug text-[var(--text)]">{category.label}</span>
    </Link>
  );
}

function BusinessTypeCard({
  active,
  href,
  businessType,
}: {
  active: boolean;
  href: string;
  businessType: PublicBusinessTypeCard;
}) {
  return (
    <Link
      className={cn(
        "group flex min-h-20 items-center gap-3 rounded-[var(--radius-card)] border bg-[var(--surface)] p-3.5 text-left shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
        active ? "border-[var(--primary)] bg-[var(--primary-light)]" : "border-[var(--border)]",
      )}
      href={href}
    >
      <div
        className={cn(
          "grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)]",
          businessTypeIconTone(businessType.value),
        )}
      >
        <BusinessTypeIcon value={businessType.value} />
      </div>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-1 block text-sm font-semibold text-[var(--text)]">{businessType.label}</span>
        <span className="mt-0.5 block text-xs tabular-nums text-[var(--muted)]">
          {businessType.count} {businessType.count === 1 ? "local" : "locales"}
        </span>
      </span>
    </Link>
  );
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
  const className = "h-5 w-5";

  if (value === "food") return <Utensils className={className} />;
  if (value === "fashion") return <Shirt className={className} />;
  if (value === "footwear") return <ShoppingBag className={className} />;
  if (value === "pharmacy") return <Pill className={className} />;
  if (value === "market") return <Store className={className} />;
  if (value === "beauty") return <Sparkles className={className} />;
  if (value === "home") return <House className={className} />;
  if (value === "electronics") return <Smartphone className={className} />;
  if (value === "services") return <Briefcase className={className} />;
  return <Store className={className} />;
}

function categoryIconTone(value: string, label: string) {
  const text = `${value} ${label}`.toLowerCase();

  if (text.includes("hamb") || text.includes("burger") || text.includes("carne")) return "bg-amber-50 text-amber-700";
  if (text.includes("pizza")) return "bg-orange-50 text-orange-700";
  if (text.includes("sushi") || text.includes("japon")) return "bg-rose-50 text-rose-700";
  if (text.includes("beb") || text.includes("refresco") || text.includes("drink")) return "bg-sky-50 text-sky-700";
  if (text.includes("post") || text.includes("dulce") || text.includes("helad")) return "bg-pink-50 text-pink-700";
  if (text.includes("ensal") || text.includes("salud") || text.includes("vegan")) return "bg-emerald-50 text-emerald-700";
  if (text.includes("pollo")) return "bg-yellow-50 text-yellow-700";
  if (text.includes("cafe") || text.includes("coffee")) return "bg-stone-100 text-stone-700";
  if (text.includes("sand") || text.includes("combo")) return "bg-cyan-50 text-cyan-700";
  if (text.includes("ropa") || text.includes("lenceria") || text.includes("accesorio")) return "bg-fuchsia-50 text-fuchsia-700";
  if (text.includes("zapato") || text.includes("zapatilla") || text.includes("sandalia") || text.includes("bota")) return "bg-violet-50 text-violet-700";
  if (text.includes("farm") || text.includes("dermo") || text.includes("suplement") || text.includes("orto")) return "bg-emerald-50 text-emerald-700";
  if (text.includes("super") || text.includes("market") || text.includes("panader") || text.includes("fruta")) return "bg-lime-50 text-lime-700";
  if (text.includes("belleza") || text.includes("barber") || text.includes("maquill") || text.includes("skin") || text.includes("perfume")) return "bg-rose-50 text-rose-700";
  if (text.includes("hogar") || text.includes("mueble") || text.includes("decor") || text.includes("ferreter")) return "bg-orange-50 text-orange-700";
  if (text.includes("celular") || text.includes("comput") || text.includes("tech") || text.includes("gaming")) return "bg-sky-50 text-sky-700";
  if (text.includes("lavander") || text.includes("imprent") || text.includes("papeler") || text.includes("mensaj")) return "bg-indigo-50 text-indigo-700";

  return "bg-[var(--primary-light)] text-[var(--primary)]";
}

function CategoryIcon({ value, label }: { value: string; label: string }) {
  const text = `${value} ${label}`.toLowerCase();
  const className = "h-5 w-5";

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
  if (text.includes("celular") || text.includes("comput") || text.includes("tech") || text.includes("gaming")) return <Smartphone className={className} />;
  if (text.includes("lavander") || text.includes("imprent") || text.includes("papeler") || text.includes("mensaj")) return <Briefcase className={className} />;

  return <Utensils className={className} />;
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

function restaurantHeroSubtitle(card: PublicRestaurantCard) {
  if (card.isTemporarilyClosed) return card.currentAnnouncement?.title || "Cerrado temporalmente";
  return (
    card.currentAnnouncement?.title ||
    card.popularProducts.slice(0, 2).join(" · ") ||
    card.categories.slice(0, 2).join(" · ") ||
    card.restaurant.city ||
    `${businessCatalogLabelTitle(card.restaurant.businessType)} disponible`
  );
}

function MobileHeroCarousel({ restaurants }: { restaurants: PublicRestaurantCard[] }) {
  if (!restaurants.length) return null;

  return (
    <div>
      <div className="public-scrollbar -mx-4 overflow-x-auto px-4 pb-2">
        <div className="flex snap-x snap-mandatory gap-3 pr-4">
          {restaurants.map((card, index) => {
            const imageSrc = isDisplayImage(card.restaurant.bannerUrl) ? card.restaurant.bannerUrl : defaultProductImage;
            return (
              <Link
                className="group relative min-h-[196px] w-[84vw] max-w-[340px] shrink-0 snap-start overflow-hidden rounded-[var(--radius-card)] border border-white/12 bg-[#12355B] text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C7F000]"
                href={publicRestaurantPath(card.restaurant.slug)}
                key={card.restaurant.id}
              >
                <Image
                  alt={card.restaurant.name}
                  className="object-cover transition duration-500 group-hover:scale-105"
                  fill
                  priority={index === 0}
                  sizes="85vw"
                  src={imageSrc}
                />
                <span className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_31_54_/_0.12)_0%,rgb(11_31_54_/_0.52)_50%,rgb(11_31_54_/_0.92)_100%)]" />
                <span className="absolute inset-x-0 bottom-0 z-10 p-4">
                  <span className="mb-2.5 inline-flex w-fit items-center gap-1.5 rounded-md bg-[#C7F000] px-2 py-0.5 text-xs font-semibold text-[#0B1F36]">
                    <TrendingUp className="h-3.5 w-3.5" />
                    #{index + 1} más usado
                  </span>
                  <span className="flex items-end gap-3">
                    <RestaurantLogo card={card} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-lg font-semibold leading-tight">{card.restaurant.name}</span>
                      <span className="mt-0.5 block line-clamp-1 text-xs text-white/75">{restaurantHeroSubtitle(card)}</span>
                    </span>
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RestaurantLogo({ card, size = "md" }: { card: PublicRestaurantCard; size?: "sm" | "md" }) {
  const isImage = isDisplayImage(card.restaurant.logoUrl);
  const className = size === "sm" ? "h-12 w-12 rounded-lg" : "h-16 w-16 rounded-xl";
  const textLogo = initials(card.restaurant.name);

  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden bg-[var(--primary)] text-sm font-semibold text-[var(--color-on-primary)] ring-1 ring-white/20",
        className,
      )}
    >
      {isImage ? (
        <Image alt={card.restaurant.name} className="h-full w-full object-cover" height={64} src={card.restaurant.logoUrl} width={64} />
      ) : (
        <span aria-hidden="true">{textLogo || <Store className="h-4 w-4" />}</span>
      )}
    </span>
  );
}

function RankingPanel({
  cards,
  title,
  metric,
  value,
  icon,
}: {
  cards: PublicRestaurantCard[];
  title: string;
  metric: string;
  value: (card: PublicRestaurantCard) => number;
  icon: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <SectionHeader eyebrow="Ranking" title={title} />
      <Card className="p-3 sm:p-4">
        {cards.length ? (
          <div className="divide-y divide-[var(--border)]">
            {cards.map((card, index) => (
              <Link
                className="grid grid-cols-[28px_48px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-2.5 transition hover:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                href={publicRestaurantPath(card.restaurant.slug)}
                key={card.restaurant.id}
              >
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--primary-light)] text-xs font-semibold tabular-nums text-[var(--primary)]">
                  {index + 1}
                </span>
                <RestaurantLogo card={card} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[var(--text)]">{card.restaurant.name}</span>
                  <span className="block truncate text-xs tabular-nums text-[var(--muted)]">
                    {value(card)} {metric}
                  </span>
                </span>
                <span className="text-[var(--muted)]">{icon}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 px-2 py-4 text-sm text-[var(--muted)]">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] text-[var(--primary)]">
              {icon}
            </span>
            <div>
              <p className="font-medium text-[var(--text)]">Sin datos suficientes todavía</p>
              <p className="text-xs text-[var(--muted)]">Este ranking se actualiza automáticamente con la actividad pública.</p>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}

function DishCard({ dish }: { dish: PublicDishCard }) {
  const imageSrc = isDisplayImage(dish.imageUrl) ? dish.imageUrl : defaultProductImage;
  return (
    <Link
      className="group overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-px hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
      href={publicRestaurantPath(dish.restaurantSlug)}
    >
      <div className="relative aspect-[4/3] bg-[var(--color-surface)]">
        <Image alt={dish.name} className="object-cover transition duration-300 group-hover:scale-[1.03]" fill sizes="(min-width:1024px) 25vw, 50vw" src={imageSrc} />
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-[#0B1F36]/85 px-2 py-0.5 text-xs font-medium text-[#C7F000] backdrop-blur-sm">
          <Flame className="h-3 w-3" />
          <span className="tabular-nums">{dish.orderCount}</span> pedidos
        </span>
      </div>
      <div className="p-3.5">
        <p className="truncate text-xs font-medium text-[var(--muted)]">{dish.restaurantName}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-[var(--text)]">{dish.name}</h3>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-semibold tabular-nums text-[var(--primary)]">{formatMoney(dish.price)}</span>
          <Badge tone="lime">Pedir</Badge>
        </div>
      </div>
    </Link>
  );
}
