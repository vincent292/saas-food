import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PublicRestaurantOrderClient } from "@/components/public-menu/PublicRestaurantOrderClient";
import { RestaurantThemeProvider } from "@/components/restaurant/RestaurantThemeProvider";
import { categoryService } from "@/lib/services/category.service";
import { announcementService } from "@/lib/services/announcement.service";
import { productService } from "@/lib/services/product.service";
import { publicDirectoryService } from "@/lib/services/public-directory.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { bankOrderPaymentService } from "@/lib/services/bank-qr.service";
import { absoluteUrl } from "@/lib/seo/site-url";
import { settingsService } from "@/lib/services/settings.service";
import { brasaDemoSlug, presentBrasaProducts, presentBrasaRestaurant } from "@/lib/utils/brasa-demo";
import { readBrasaTheme } from "@/lib/utils/brasa-theme.server";
import { publicRestaurantPath } from "@/lib/utils/public-routes";
import type { ProductConfiguration } from "@/types/product.types";
import type { ProductStockAvailability } from "@/types/product.types";
import type { BusinessHour, Restaurant, RestaurantAnnouncement, RestaurantDeliveryZone, RestaurantSettings } from "@/types/restaurant.types";

type PublicRestaurantPageData = {
  dynamicQrAvailable: boolean;
  restaurant: Restaurant;
  settings: RestaurantSettings | null;
  businessHours: BusinessHour[];
  categories: Awaited<ReturnType<typeof categoryService.listPublicByRestaurant>>;
  products: Awaited<ReturnType<typeof productService.listPublicAvailableByRestaurant>>;
  stockAvailability: ProductStockAvailability[];
  configuration: ProductConfiguration;
  announcements: RestaurantAnnouncement[];
  deliveryZones: RestaurantDeliveryZone[];
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

const getPublicRestaurantPageData = cache(async (restaurantSlug: string): Promise<PublicRestaurantPageData | null> => {
  const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);

  if (!restaurant) {
    return null;
  }

  const [settings, businessHours, categories, products, configuration, announcements, deliveryZones] = await Promise.all([
    settingsService.getPublicRestaurantSettings(restaurant.id),
    settingsService.listPublicBusinessHours(restaurant.id),
    categoryService.listPublicByRestaurant(restaurant.id),
    productService.listPublicAvailableByRestaurant(restaurant.id),
    productService.listPublicConfigurationsByRestaurant(restaurant.id),
    announcementService.listCurrentPublic(restaurant.id),
    restaurantService.listPublicDeliveryZones(restaurant.id),
  ]);
  const stockAvailability = await productService.listPublicStockAvailability(restaurant, products);
  const dynamicQrAvailable = await bankOrderPaymentService.availableForRestaurant(restaurant.id, settings?.currency);

  const data = { restaurant, settings, businessHours, categories, products, stockAvailability, configuration, announcements, deliveryZones, dynamicQrAvailable };
  return data;
});

export async function generateViewport({
  params,
}: {
  params: Promise<{ restaurantSlug: string }>;
}): Promise<Viewport> {
  const { restaurantSlug } = await params;
  const pageData = await getPublicRestaurantPageData(restaurantSlug);

  if (!pageData) {
    return { themeColor: "#12355B", colorScheme: "light dark", viewportFit: "cover" };
  }

  if (pageData.restaurant.slug === brasaDemoSlug) {
    const brasaTheme = await readBrasaTheme(pageData.restaurant.slug);
    return {
      themeColor: brasaTheme === "horno" ? "#21100c" : "#faf5ee",
      colorScheme: brasaTheme === "horno" ? "dark" : "light",
      viewportFit: "cover",
    };
  }

  const brandColor =
    pageData.restaurant.theme?.navBackground ||
    pageData.restaurant.theme?.background ||
    pageData.restaurant.primaryColor ||
    "#12355B";

  return {
    themeColor: brandColor,
    colorScheme: "light dark",
    viewportFit: "cover",
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ restaurantSlug: string }>;
}): Promise<Metadata> {
  const { restaurantSlug } = await params;
  const pageData = await getPublicRestaurantPageData(restaurantSlug);

  if (!pageData) {
    return {
      title: "Tienda no disponible",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const restaurant = presentBrasaRestaurant(pageData.restaurant);
  const path = publicRestaurantPath(restaurant.slug);
  const title = `${restaurant.name} - Pedidos online`;
  const description = restaurant.description || `Haz tu pedido online en ${restaurant.name}${restaurant.city ? `, ${restaurant.city}` : ""}.`;
  const imageUrl = restaurant.bannerUrl || restaurant.logoUrl || "/brand/yopido-social-cover.png";

  return {
    title,
    description,
    alternates: {
      canonical: absoluteUrl(path),
    },
    openGraph: {
      type: "website",
      url: absoluteUrl(path),
      title,
      description,
      siteName: "yopido.shop",
      images: [{ url: imageUrl, width: 1200, height: 630, alt: restaurant.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function RestaurantPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string }>;
  searchParams: Promise<{ error?: string; pedido?: string; estilo?: string }>;
}) {
  const [{ restaurantSlug }, { error, pedido, estilo }] = await Promise.all([params, searchParams]);
  const pageData = await getPublicRestaurantPageData(restaurantSlug);

  if (!pageData) {
    notFound();
  }

  const { restaurant, settings, businessHours, categories, products, stockAvailability, configuration, announcements, deliveryZones } = pageData;
  const isBrasaDemo = restaurant.slug === brasaDemoSlug;
  const demoTheme = await readBrasaTheme(restaurant.slug, estilo);
  publicDirectoryService.recordVisit(restaurant.id).catch(() => null);

  return (
    <RestaurantThemeProvider>
      <PublicRestaurantOrderClient dynamicQrAvailable={pageData.dynamicQrAvailable} initialDemoTheme={demoTheme} announcements={announcements} businessHours={businessHours} categories={categories} configuration={configuration} deliveryZones={deliveryZones} initialOrderOpen={pedido === "1" || Boolean(error)} orderError={error} products={isBrasaDemo ? presentBrasaProducts(products) : products} restaurant={presentBrasaRestaurant(restaurant)} settings={settings} stockAvailability={stockAvailability} />
    </RestaurantThemeProvider>
  );
}
