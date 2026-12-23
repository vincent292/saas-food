import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import {
  categoriesForBusinessType,
  restaurantBusinessTypeDescription,
  restaurantBusinessTypeLabel,
  restaurantBusinessTypeOptions,
  restaurantCategoryLabel,
  restaurantCategoryOptions,
} from "@/lib/restaurant-directory-options";
import { restaurantService } from "@/lib/services/restaurant.service";
import type { BusinessType, Restaurant } from "@/types/restaurant.types";

type CategoryRow = {
  id: string;
  restaurant_id: string;
  name: string;
  is_active: boolean;
};

type ProductRow = {
  id: string;
  restaurant_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  compare_at_price?: number | null;
  product_kind?: "standard" | "promotion" | "lunch" | null;
  is_featured?: boolean | null;
  available_from?: string | null;
  available_until?: string | null;
  available_days?: number[] | null;
  available_start_time?: string | null;
  available_end_time?: string | null;
  image_url: string | null;
  is_available: boolean;
  order_count: number | null;
};

type OrderRow = {
  restaurant_id: string;
  created_at: string;
};

type VisitRow = {
  restaurant_id: string;
  visited_at: string;
};

type AnnouncementRow = {
  restaurant_id: string;
  type: "announcement" | "closure";
  title: string;
  body: string | null;
  image_url: string | null;
  starts_at: string;
  ends_at: string | null;
};

type DirectoryCacheEntry = {
  expiresAt: number;
  restaurantIds: string;
  value: PublicDirectory;
};

export type PublicRestaurantCard = {
  restaurant: Restaurant;
  primaryCategory: string;
  primaryCategoryLabel: string;
  categories: string[];
  orders30d: number;
  visits7d: number;
  popularProducts: string[];
  currentAnnouncement?: {
    type: "announcement" | "closure";
    title: string;
    body: string;
    imageUrl: string;
    startsAt: string;
    endsAt?: string;
  };
  isTemporarilyClosed: boolean;
};

export type PublicDishCard = {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  compareAtPrice?: number;
  productKind?: "standard" | "promotion" | "lunch";
  categoryName?: string;
  orderCount: number;
};

export type PublicPromoBanner = {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  restaurantLogoUrl: string;
  restaurantCity: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  price?: number;
  compareAtPrice?: number;
  discountPercent?: number;
  badge: string;
  source: "owner_promotion" | "owner_announcement" | "featured_combo";
  href: string;
};

export type PublicCategoryCard = {
  value: string;
  label: string;
  businessType: BusinessType;
  imageUrl: string;
  count: number;
};

export type PublicBusinessTypeCard = {
  value: BusinessType;
  label: string;
  description: string;
  imageUrl: string;
  count: number;
};

export type PublicDirectory = {
  restaurants: PublicRestaurantCard[];
  categories: string[];
  businessTypes: BusinessType[];
  locations: string[];
  businessTypeCards: PublicBusinessTypeCard[];
  categoryCards: PublicCategoryCard[];
  mostVisited: PublicRestaurantCard[];
  mostOrderedRestaurants: PublicRestaurantCard[];
  mostOrderedDishes: PublicDishCard[];
  dishSuggestions: PublicDishCard[];
  dailyPromos: PublicPromoBanner[];
  hasActiveOwnerPromos: boolean;
};

function daysAgoIso(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function activePublicRestaurants(restaurants: Restaurant[]) {
  return restaurants.filter((restaurant) => restaurant.status === "active" && restaurant.activeModules?.includes("public_menu"));
}

function imageUrl(value?: string | null) {
  return value && (value.startsWith("http") || value.startsWith("/")) ? value : "";
}

function isRealDisplayImage(value?: string | null) {
  const clean = imageUrl(value);
  if (!clean) return false;
  const lowered = clean.toLowerCase();
  return !lowered.includes("defalut") && !lowered.includes("imagendefault") && !lowered.includes("default");
}

function getBoliviaNowParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/La_Paz",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayStr = parts.find((part) => part.type === "weekday")?.value ?? "Mon";
  const hourRaw = Number(parts.find((part) => part.type === "hour")?.value ?? "12");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  return {
    dayOfWeek: weekdayMap[weekdayStr] ?? 1,
    timeHHMM: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    timestamp: now.getTime(),
  };
}

function isProductActiveInSchedule(product: ProductRow, nowParts: ReturnType<typeof getBoliviaNowParts>) {
  if (product.available_from) {
    const fromMs = Date.parse(product.available_from);
    if (!Number.isNaN(fromMs) && nowParts.timestamp < fromMs) return false;
  }
  if (product.available_until) {
    const untilMs = Date.parse(product.available_until);
    if (!Number.isNaN(untilMs) && nowParts.timestamp > untilMs) return false;
  }
  if (Array.isArray(product.available_days) && product.available_days.length > 0) {
    if (!product.available_days.includes(nowParts.dayOfWeek)) return false;
  }
  const start = product.available_start_time?.slice(0, 5);
  const end = product.available_end_time?.slice(0, 5);
  if (start && nowParts.timeHHMM < start) return false;
  if (end && nowParts.timeHHMM > end) return false;
  return true;
}

const CATEGORY_MATCH_ALIASES: Record<string, string[]> = {
  pizzas: ["pizza"],
  pollo_frito: ["pollo", "broaster", "alita", "wing", "boneless"],
  hamburguesas: ["hamburg", "burger"],
  comida_casera: ["almuerzo", "casera", "menu", "sopa", "plato", "criolla"],
  cafeteria: ["cafe", "coffee", "postre", "torta", "pastel", "saltena"],
  bebidas: ["bebida", "refresco", "jugo", "gaseosa", "agua", "coca", "sprite", "trago"],
  helados_postres: ["helado", "postre", "dulce", "torta"],
  sandwiches_combos: ["combo", "sandwich", "familiar", "junte"],
};

const directoryCache = new Map<string, DirectoryCacheEntry>();
const DIRECTORY_CACHE_TTL_MS = 15_000;

function directoryCacheKey({
  search = "",
  category = "",
  city = "",
  businessType = "",
}: {
  search?: string;
  category?: string;
  city?: string;
  businessType?: string;
}) {
  return JSON.stringify({
    search: normalize(search),
    category: normalize(category),
    city: normalize(city),
    businessType: normalize(businessType),
  });
}

function emptyDirectory(): PublicDirectory {
  return { restaurants: [], categories: [], businessTypes: [], locations: [], businessTypeCards: [], categoryCards: [], mostVisited: [], mostOrderedRestaurants: [], mostOrderedDishes: [], dishSuggestions: [], dailyPromos: [], hasActiveOwnerPromos: false };
}

function countByRestaurant<T extends { restaurant_id: string }>(rows: T[]) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.restaurant_id, (counts.get(row.restaurant_id) ?? 0) + 1);
  }
  return counts;
}

export const publicDirectoryService = {
  async recordVisit(restaurantId: string) {
    if (!hasSupabaseEnv()) {
      return;
    }

    const supabase = createPublicServerClient();
    if (!supabase) {
      return;
    }
    await supabase.from("restaurant_public_visits").insert({ restaurant_id: restaurantId });
  },

  async getDirectory({
    search = "",
    category = "",
    city = "",
    businessType = "",
  }: {
    search?: string;
    category?: string;
    city?: string;
    businessType?: string;
  } = {}): Promise<PublicDirectory> {
    if (!hasSupabaseEnv()) {
      return emptyDirectory();
    }

    const supabase = createPublicServerClient();
    if (!supabase) {
      return emptyDirectory();
    }
    const restaurants = activePublicRestaurants(await restaurantService.listPublicDirectoryRestaurants());
    const restaurantIds = restaurants.map((restaurant) => restaurant.id);

    if (!restaurantIds.length) {
      return emptyDirectory();
    }

    const cacheKey = directoryCacheKey({ search, category, city, businessType });
    const visibleRestaurantIds = restaurantIds.join(",");
    const cached = directoryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && cached.restaurantIds === visibleRestaurantIds) {
      return cached.value;
    }

    const since7d = daysAgoIso(7);
    const since30d = daysAgoIso(30);
    const now = new Date().toISOString();
    const [{ data: categoryRows }, { data: productRows }, { data: orderRows }, { data: visitRows }, { data: announcementRows }] = await Promise.all([
      supabase.from("categories").select("id,restaurant_id,name,is_active").in("restaurant_id", restaurantIds).eq("is_active", true),
      supabase.from("products").select("id,restaurant_id,category_id,name,description,price,compare_at_price,product_kind,is_featured,available_from,available_until,available_days,available_start_time,available_end_time,image_url,is_available,order_count").in("restaurant_id", restaurantIds).eq("is_available", true),
      supabase.from("orders").select("restaurant_id,created_at").in("restaurant_id", restaurantIds).gte("created_at", since30d),
      supabase.from("restaurant_public_visits").select("restaurant_id,visited_at").in("restaurant_id", restaurantIds).gte("visited_at", since7d),
      supabase
        .from("restaurant_announcements")
        .select("restaurant_id,type,title,body,image_url,starts_at,ends_at")
        .in("restaurant_id", restaurantIds)
        .eq("is_active", true)
        .lte("starts_at", now)
        .or(`ends_at.is.null,ends_at.gte.${now}`)
        .order("type", { ascending: false })
        .order("starts_at", { ascending: false }),
    ]);

    const categories = (categoryRows ?? []) as CategoryRow[];
    const nowParts = getBoliviaNowParts();
    const rawProducts = (productRows ?? []) as ProductRow[];
    const products = rawProducts.filter((product) => isProductActiveInSchedule(product, nowParts));
    const orders = (orderRows ?? []) as OrderRow[];
    const visits = (visitRows ?? []) as VisitRow[];
    const announcements = (announcementRows ?? []) as AnnouncementRow[];
    const restaurantById = new Map(restaurants.map((restaurant) => [restaurant.id, restaurant]));
    const categoryById = new Map(categories.map((item) => [item.id, item.name]));
    const ordersCountByRestaurant = countByRestaurant(orders);
    const visitsCountByRestaurant = countByRestaurant(visits);
    const productsByRestaurant = new Map<string, ProductRow[]>();
    const announcementByRestaurant = new Map<string, AnnouncementRow>();

    for (const announcement of announcements) {
      if (!announcementByRestaurant.has(announcement.restaurant_id) || announcement.type === "closure") {
        announcementByRestaurant.set(announcement.restaurant_id, announcement);
      }
    }

    for (const product of products) {
      const current = productsByRestaurant.get(product.restaurant_id) ?? [];
      current.push(product);
      productsByRestaurant.set(product.restaurant_id, current);
    }

    const cards = restaurants.map<PublicRestaurantCard>((restaurant) => {
      const restaurantProducts = productsByRestaurant.get(restaurant.id) ?? [];
      const restaurantCategories = Array.from(
        new Set(
          restaurantProducts
            .filter((product) => product.category_id)
            .map((product) => categoryById.get(product.category_id ?? ""))
            .filter((name): name is string => Boolean(name)),
        ),
      );
      const popularProducts = [...restaurantProducts]
        .sort((left, right) => Number(right.order_count ?? 0) - Number(left.order_count ?? 0))
        .slice(0, 3)
        .map((product) => product.name);
      const primaryCategory = restaurant.publicCategory || "";
      const currentAnnouncement = announcementByRestaurant.get(restaurant.id);

      return {
        restaurant,
        primaryCategory,
        primaryCategoryLabel: restaurantCategoryLabel(primaryCategory) || restaurantCategories[0] || restaurantBusinessTypeLabel(restaurant.businessType) || "Negocio",
        categories: restaurantCategories,
        orders30d: ordersCountByRestaurant.get(restaurant.id) ?? 0,
        visits7d: visitsCountByRestaurant.get(restaurant.id) ?? 0,
        popularProducts,
        currentAnnouncement: currentAnnouncement
          ? {
              type: currentAnnouncement.type,
              title: currentAnnouncement.title,
              body: currentAnnouncement.body ?? "",
              imageUrl: currentAnnouncement.image_url ?? "",
              startsAt: currentAnnouncement.starts_at,
              endsAt: currentAnnouncement.ends_at ?? undefined,
            }
          : undefined,
        isTemporarilyClosed: currentAnnouncement?.type === "closure",
      };
    });

    const restaurantIdsWithActivePromo = new Set<string>();
    for (const product of products) {
      const catName = normalize(categoryById.get(product.category_id ?? "") ?? "");
      const hasDiscount = typeof product.compare_at_price === "number" && Number(product.compare_at_price) > Number(product.price);
      if (product.product_kind === "promotion" || hasDiscount || catName.includes("promo")) {
        restaurantIdsWithActivePromo.add(product.restaurant_id);
      }
    }
    for (const announcement of announcements) {
      if (announcement.type === "announcement") {
        restaurantIdsWithActivePromo.add(announcement.restaurant_id);
      }
    }

    const searchNeedle = normalize(search);
    const categoryNeedle = normalize(category);
    const cityNeedle = normalize(city);
    const businessTypeNeedle = normalize(businessType);
    const categoryAliases = CATEGORY_MATCH_ALIASES[categoryNeedle] ?? [];
    const filteredRestaurants = cards.filter((card) => {
      const restaurantProducts = productsByRestaurant.get(card.restaurant.id) ?? [];
      const matchesSearch =
        !searchNeedle ||
        normalize(card.restaurant.name).includes(searchNeedle) ||
        normalize(card.restaurant.city).includes(searchNeedle) ||
        normalize(restaurantBusinessTypeLabel(card.restaurant.businessType)).includes(searchNeedle) ||
        normalize(card.primaryCategoryLabel).includes(searchNeedle) ||
        card.categories.some((item) => normalize(item).includes(searchNeedle)) ||
        restaurantProducts.some((item) => normalize(item.name).includes(searchNeedle));
      const matchesCategory =
        !categoryNeedle ||
        (categoryNeedle === "promos" && restaurantIdsWithActivePromo.has(card.restaurant.id)) ||
        normalize(card.primaryCategory) === categoryNeedle ||
        normalize(card.primaryCategoryLabel) === categoryNeedle ||
        card.categories.some((item) => normalize(item) === categoryNeedle) ||
        (categoryAliases.length > 0 &&
          (categoryAliases.some((alias) => normalize(card.primaryCategoryLabel).includes(alias)) ||
            card.categories.some((item) => categoryAliases.some((alias) => normalize(item).includes(alias))) ||
            restaurantProducts.some((item) => categoryAliases.some((alias) => normalize(item.name).includes(alias)))));
      const matchesBusinessType =
        !businessTypeNeedle ||
        normalize(card.restaurant.businessType) === businessTypeNeedle ||
        normalize(restaurantBusinessTypeLabel(card.restaurant.businessType)) === businessTypeNeedle;
      const matchesCity = !cityNeedle || normalize(card.restaurant.city) === cityNeedle;
      return matchesSearch && matchesCategory && matchesBusinessType && matchesCity;
    });

    const firstRestaurantByCategory = new Map<string, Restaurant>();
    const restaurantIdsByCategory = new Map<string, Set<string>>();
    const firstRestaurantByBusinessType = new Map<BusinessType, Restaurant>();
    const restaurantIdsByBusinessType = new Map<BusinessType, Set<string>>();
    for (const card of cards) {
      if (!firstRestaurantByCategory.has(card.primaryCategory)) {
        firstRestaurantByCategory.set(card.primaryCategory, card.restaurant);
      }
      const current = restaurantIdsByCategory.get(card.primaryCategory) ?? new Set<string>();
      current.add(card.restaurant.id);
      restaurantIdsByCategory.set(card.primaryCategory, current);

      if (!firstRestaurantByBusinessType.has(card.restaurant.businessType)) {
        firstRestaurantByBusinessType.set(card.restaurant.businessType, card.restaurant);
      }
      const currentBusinessType = restaurantIdsByBusinessType.get(card.restaurant.businessType) ?? new Set<string>();
      currentBusinessType.add(card.restaurant.id);
      restaurantIdsByBusinessType.set(card.restaurant.businessType, currentBusinessType);
    }

    const firstProductImageByCategory = new Map<string, string>();
    const firstProductImageByBusinessType = new Map<BusinessType, string>();
    for (const product of products) {
      if (!product.image_url) {
        continue;
      }

      const restaurant = restaurantById.get(product.restaurant_id);
      const publicCategory = restaurant?.publicCategory ?? "";
      if (publicCategory && !firstProductImageByCategory.has(publicCategory)) {
        firstProductImageByCategory.set(publicCategory, product.image_url);
      }

      const currentBusinessType = restaurant?.businessType;
      if (currentBusinessType && !firstProductImageByBusinessType.has(currentBusinessType)) {
        firstProductImageByBusinessType.set(currentBusinessType, product.image_url);
      }
    }

    const businessTypeCards = restaurantBusinessTypeOptions.map((option) => {
      const firstRestaurant = firstRestaurantByBusinessType.get(option.value);
      const businessTypeRestaurantIds = restaurantIdsByBusinessType.get(option.value);

      return {
        value: option.value,
        label: option.label,
        description: restaurantBusinessTypeDescription(option.value),
        imageUrl: imageUrl(firstRestaurant?.bannerUrl) || imageUrl(firstProductImageByBusinessType.get(option.value)) || imageUrl(firstRestaurant?.logoUrl),
        count: businessTypeRestaurantIds?.size ?? 0,
      };
    });

    const categoryCards = (businessType ? categoriesForBusinessType(businessType) : restaurantCategoryOptions).map((option) => {
      const firstRestaurant = firstRestaurantByCategory.get(option.value);
      const categoryRestaurantIds = restaurantIdsByCategory.get(option.value);

      return {
        value: option.value,
        label: option.label,
        businessType: option.businessType,
        imageUrl: imageUrl(firstRestaurant?.bannerUrl) || imageUrl(firstProductImageByCategory.get(option.value)) || imageUrl(firstRestaurant?.logoUrl),
        count: categoryRestaurantIds?.size ?? 0,
      };
    });

    const filteredRestaurantIds = new Set(filteredRestaurants.map((card) => card.restaurant.id));
    const suggestionProducts = products.filter((product) => filteredRestaurantIds.has(product.restaurant_id));
    const dishSuggestions = [...suggestionProducts]
      .sort((left, right) => Number(right.order_count ?? 0) - Number(left.order_count ?? 0))
      .slice(0, 48)
      .map((product): PublicDishCard | null => {
        const restaurant = restaurantById.get(product.restaurant_id);
        return restaurant
          ? {
              id: product.id,
              restaurantId: restaurant.id,
              restaurantName: restaurant.name,
              restaurantSlug: restaurant.slug,
              name: product.name,
              description: product.description ?? "",
              imageUrl: product.image_url ?? "",
              price: Number(product.price),
              compareAtPrice: product.compare_at_price != null ? Number(product.compare_at_price) : undefined,
              productKind: product.product_kind ?? "standard",
              categoryName: categoryById.get(product.category_id ?? "") ?? undefined,
              orderCount: Number(product.order_count ?? 0),
            }
          : null;
      })
      .filter((product): product is PublicDishCard => Boolean(product));
    const mostOrderedDishes = dishSuggestions.filter((product) => product.orderCount > 0).slice(0, 12);

    // Build "Promos del día" carousel directly from owner-activated promotions & announcements
    const openRestaurantIds = new Set(
      filteredRestaurants.filter((card) => !card.isTemporarilyClosed).map((card) => card.restaurant.id),
    );
    const ownerPromoBanners: PublicPromoBanner[] = [];
    const seenPromoIds = new Set<string>();

    // 1. Owner-activated product promotions (product_kind = 'promotion' or compare_at_price > price)
    const activePromoProducts = suggestionProducts
      .filter((product) => {
        if (!openRestaurantIds.has(product.restaurant_id)) return false;
        const price = Number(product.price);
        const compareAt = product.compare_at_price != null ? Number(product.compare_at_price) : 0;
        return product.product_kind === "promotion" || (compareAt > price && price > 0);
      })
      .sort((left, right) => {
        const leftHasImg = isRealDisplayImage(left.image_url) ? 1 : 0;
        const rightHasImg = isRealDisplayImage(right.image_url) ? 1 : 0;
        if (rightHasImg !== leftHasImg) return rightHasImg - leftHasImg;
        return Number(right.order_count ?? 0) - Number(left.order_count ?? 0);
      });

    for (const product of activePromoProducts.slice(0, 8)) {
      const restaurant = restaurantById.get(product.restaurant_id);
      if (!restaurant) continue;
      const price = Number(product.price);
      const compareAt = product.compare_at_price != null && Number(product.compare_at_price) > price ? Number(product.compare_at_price) : undefined;
      const discountPercent = compareAt ? Math.round(((compareAt - price) / compareAt) * 100) : undefined;
      const bannerImage =
        (isRealDisplayImage(product.image_url) ? imageUrl(product.image_url) : "") ||
        (isRealDisplayImage(restaurant.bannerUrl) ? imageUrl(restaurant.bannerUrl) : "");

      seenPromoIds.add(product.id);
      ownerPromoBanners.push({
        id: `promo-product-${product.id}`,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        restaurantLogoUrl: imageUrl(restaurant.logoUrl),
        restaurantCity: restaurant.city,
        title: product.name,
        subtitle: product.description?.trim() || `Promo activa en ${restaurant.name}`,
        imageUrl: bannerImage,
        price,
        compareAtPrice: compareAt,
        discountPercent,
        badge: discountPercent && discountPercent >= 5 ? `-${discountPercent}% OFF` : "Promo activa",
        source: "owner_promotion",
        href: `/r/${restaurant.slug}`,
      });
    }

    // 2. Active restaurant announcements (type = 'announcement')
    for (const announcement of announcements) {
      if (announcement.type !== "announcement" || !openRestaurantIds.has(announcement.restaurant_id)) continue;
      const restaurant = restaurantById.get(announcement.restaurant_id);
      if (!restaurant) continue;
      const bannerImage =
        (isRealDisplayImage(announcement.image_url) ? imageUrl(announcement.image_url) : "") ||
        (isRealDisplayImage(restaurant.bannerUrl) ? imageUrl(restaurant.bannerUrl) : "");

      ownerPromoBanners.push({
        id: `promo-ann-${announcement.restaurant_id}-${announcement.starts_at}`,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        restaurantLogoUrl: imageUrl(restaurant.logoUrl),
        restaurantCity: restaurant.city,
        title: announcement.title,
        subtitle: announcement.body?.trim() || `Anuncio activo en ${restaurant.name}`,
        imageUrl: bannerImage,
        badge: "Novedad hoy",
        source: "owner_announcement",
        href: `/r/${restaurant.slug}`,
      });
    }

    const hasActiveOwnerPromos = ownerPromoBanners.length > 0;
    const dailyPromos: PublicPromoBanner[] = [...ownerPromoBanners];

    // 3. Smart fallback combos/featured items with real photos so the carousel is never bare when < 4 owner promos exist
    if (dailyPromos.length < 4) {
      const comboCandidates = suggestionProducts
        .filter((product) => {
          if (seenPromoIds.has(product.id) || !openRestaurantIds.has(product.restaurant_id)) return false;
          if (Number(product.price) < 5) return false;
          const catName = normalize(categoryById.get(product.category_id ?? "") ?? "");
          const nameNorm = normalize(product.name);
          const isComboLike = catName.includes("promo") || catName.includes("combo") || nameNorm.includes("combo") || nameNorm.includes("junte") || Boolean(product.is_featured);
          return isRealDisplayImage(product.image_url) || isComboLike;
        })
        .sort((left, right) => {
          const score = (item: ProductRow) => {
            const catName = normalize(categoryById.get(item.category_id ?? "") ?? "");
            let total = Number(item.order_count ?? 0);
            if (isRealDisplayImage(item.image_url)) total += 50;
            if (catName.includes("promo")) total += 40;
            if (catName.includes("combo") || normalize(item.name).includes("combo")) total += 25;
            if (item.is_featured) total += 20;
            return total;
          };
          return score(right) - score(left);
        });

      const perRestaurantFallback = new Map<string, number>();
      for (const product of comboCandidates) {
        if (dailyPromos.length >= 6) break;
        const restaurant = restaurantById.get(product.restaurant_id);
        if (!restaurant) continue;
        const count = perRestaurantFallback.get(restaurant.id) ?? 0;
        if (count >= 2 && comboCandidates.length > 4) continue;
        const catName = categoryById.get(product.category_id ?? "") ?? "";
        const isPromoCategory = normalize(catName).includes("promo");
        const bannerImage =
          (isRealDisplayImage(product.image_url) ? imageUrl(product.image_url) : "") ||
          (isRealDisplayImage(restaurant.bannerUrl) ? imageUrl(restaurant.bannerUrl) : "");

        perRestaurantFallback.set(restaurant.id, count + 1);
        dailyPromos.push({
          id: `featured-${product.id}`,
          restaurantId: restaurant.id,
          restaurantName: restaurant.name,
          restaurantSlug: restaurant.slug,
          restaurantLogoUrl: imageUrl(restaurant.logoUrl),
          restaurantCity: restaurant.city,
          title: product.name,
          subtitle: product.description?.trim() || `${catName || "Destacado"} en ${restaurant.name}`,
          imageUrl: bannerImage,
          price: Number(product.price),
          badge: isPromoCategory ? "Promo del local" : "Destacado hoy",
          source: isPromoCategory ? "owner_promotion" : "featured_combo",
          href: `/r/${restaurant.slug}`,
        });
      }
    }

    const directory = {
      restaurants: filteredRestaurants,
      categories: categoryCards.map((option) => option.label),
      businessTypes: restaurantBusinessTypeOptions.map((option) => option.value),
      locations: Array.from(new Set(restaurants.map((restaurant) => restaurant.city).filter(Boolean))).sort((left, right) => left.localeCompare(right)),
      businessTypeCards,
      categoryCards,
      mostVisited: [...filteredRestaurants].sort((left, right) => right.visits7d - left.visits7d).slice(0, 6),
      mostOrderedRestaurants: [...filteredRestaurants].sort((left, right) => right.orders30d - left.orders30d).slice(0, 6),
      mostOrderedDishes,
      dishSuggestions,
      dailyPromos,
      hasActiveOwnerPromos,
    };

    directoryCache.set(cacheKey, {
      expiresAt: Date.now() + DIRECTORY_CACHE_TTL_MS,
      restaurantIds: visibleRestaurantIds,
      value: directory,
    });

    return directory;
  },
};
