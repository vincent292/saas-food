import { categoryService } from "@/lib/services/category.service";
import { productService } from "@/lib/services/product.service";
import { publicDirectoryService, type PublicRestaurantCard } from "@/lib/services/public-directory.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { settingsService } from "@/lib/services/settings.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import type { BusinessHour, Restaurant } from "@/types/restaurant.types";

function mobileRestaurant(restaurant: Restaurant, metrics: Pick<PublicRestaurantCard, "orders30d" | "popularProducts" | "visits7d"> = { orders30d: 0, popularProducts: [], visits7d: 0 }) {
  return {
    id: restaurant.id,
    name: restaurant.name,
    slug: restaurant.slug,
    description: restaurant.description || "Pide tus favoritos en minutos.",
    city: restaurant.city,
    address: restaurant.address,
    businessType: restaurant.businessType,
    logoUrl: restaurant.logoUrl,
    bannerUrl: restaurant.bannerUrl,
    latitude: restaurant.latitude,
    longitude: restaurant.longitude,
    visits7d: metrics.visits7d,
    orders30d: metrics.orders30d,
    popularProducts: metrics.popularProducts,
  };
}

function mobileProduct(product: Awaited<ReturnType<typeof productService.listPublicAvailableByRestaurant>>[number], configuration: Awaited<ReturnType<typeof productService.listPublicConfigurationsByRestaurant>>) {
  return {
    id: product.id,
    categoryId: product.categoryId,
    name: product.name,
    description: product.description,
    price: product.price,
    imageUrl: product.imageUrl,
    isFeatured: product.isFeatured || Boolean(product.isAutoFeatured),
    orderCount: product.orderCount,
    variants: configuration.variants
      .filter((variant) => variant.productId === product.id)
      .map((variant) => ({
        id: variant.id,
        name: variant.name,
        description: variant.description,
        priceDelta: variant.priceDelta,
      })),
    optionGroups: configuration.optionGroups
      .filter((group) => group.productId === product.id)
      .map((group) => ({
        id: group.id,
        name: group.name,
        description: group.description,
        minChoices: group.minChoices,
        maxChoices: group.maxChoices,
        isRequired: group.isRequired,
        options: group.options.map((option) => ({
          id: option.id,
          name: option.name,
          description: option.description,
          priceDelta: option.priceDelta,
        })),
      })),
  };
}

export const mobileDirectoryService = {
  async getDirectory() {
    const directory = await publicDirectoryService.getDirectory();
    const ids = directory.restaurants.map(({ restaurant }) => restaurant.id);
    const [hours, fulfillment] = ids.length ? await Promise.all([
      createPublicServerClient()?.from("business_hours")
        .select("restaurant_id,day_of_week,opens_at,closes_at,is_closed").in("restaurant_id", ids),
      createAdminClient()?.from("restaurant_settings")
        .select("restaurant_id,delivery_enabled,pickup_enabled").in("restaurant_id", ids),
    ]) : [];
    const hoursByRestaurant = new Map<string, BusinessHour[]>();
    for (const row of hours?.data ?? []) {
      const schedule = hoursByRestaurant.get(row.restaurant_id) ?? [];
      schedule.push({
        dayOfWeek: row.day_of_week,
        opensAt: row.opens_at ?? "",
        closesAt: row.closes_at ?? "",
        isClosed: row.is_closed,
      });
      hoursByRestaurant.set(row.restaurant_id, schedule);
    }
    const fulfillmentByRestaurant = new Map((fulfillment?.data ?? []).map((row) => [row.restaurant_id, row]));
    const summarize = (card: PublicRestaurantCard) => {
      const options = fulfillmentByRestaurant.get(card.restaurant.id);
      return {
        ...mobileRestaurant(card.restaurant, card),
        primaryCategory: card.primaryCategory,
        primaryCategoryLabel: card.primaryCategoryLabel,
        categories: card.categories,
        currentAnnouncementTitle: card.currentAnnouncement?.type === "announcement" ? card.currentAnnouncement.title : undefined,
        businessHours: hoursByRestaurant.get(card.restaurant.id),
        isTemporarilyClosed: card.isTemporarilyClosed,
        closureEndsAt: card.currentAnnouncement?.type === "closure" ? card.currentAnnouncement.endsAt : undefined,
        deliveryEnabled: options?.delivery_enabled,
        pickupEnabled: options?.pickup_enabled,
      };
    };
    const restaurants = directory.restaurants.map(summarize);
    const restaurantIds = new Set(ids);
    const products = directory.dishSuggestions
      .filter((product) => restaurantIds.has(product.restaurantId))
      .map((product) => ({
        id: product.id,
        restaurantId: product.restaurantId,
        restaurantName: product.restaurantName,
        restaurantSlug: product.restaurantSlug,
        name: product.name,
        description: product.description,
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        productKind: product.productKind,
        categoryName: product.categoryName,
        imageUrl: product.imageUrl,
        orderCount: product.orderCount,
      }));

    return {
      activeCity: "",
      restaurants,
      mostVisited: directory.mostVisited.map(summarize),
      mostOrderedRestaurants: directory.mostOrderedRestaurants.map(summarize),
      mostOrderedProducts: products.filter((product) => product.orderCount > 0).slice(0, 12),
      productSuggestions: products,
      dailyPromos: directory.dailyPromos.filter((promo) => restaurantIds.has(promo.restaurantId)),
      hasActiveOwnerPromos: directory.hasActiveOwnerPromos,
    };
  },

  async getRestaurant(restaurantSlug: string) {
    const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);
    if (!restaurant) return null;

    const [businessHours, categories, products, configuration] = await Promise.all([
      settingsService.listPublicBusinessHours(restaurant.id),
      categoryService.listPublicByRestaurant(restaurant.id),
      productService.listPublicAvailableByRestaurant(restaurant.id),
      productService.listPublicConfigurationsByRestaurant(restaurant.id),
    ]);

    return {
      restaurant: mobileRestaurant(restaurant),
      businessHours,
      catalog: {
        categories: categories.map((category) => ({
          id: category.id,
          name: category.name,
          description: category.description,
        })),
        products: products.map((product) => mobileProduct(product, configuration)),
      },
    };
  },
};
