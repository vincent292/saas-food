import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveCheckoutGuest } from "@/components/live-checkout/LiveCheckoutGuest";
import { RestaurantThemeProvider } from "@/components/restaurant/RestaurantThemeProvider";
import { productService } from "@/lib/services/product.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { settingsService } from "@/lib/services/settings.service";
import { publicRestaurantPath } from "@/lib/utils/public-routes";

export const metadata: Metadata = {
  title: "Pedido en el local",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function LiveCheckoutPage({ params, searchParams }: {
  params: Promise<{ restaurantSlug: string }>;
  searchParams: Promise<{ qr?: string | string[] }>;
}) {
  const [{ restaurantSlug }, { qr }] = await Promise.all([params, searchParams]);
  const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);
  if (!restaurant) notFound();
  const [products, configuration, settings] = await Promise.all([
    productService.listPublicAvailableByRestaurant(restaurant.id),
    productService.listPublicConfigurationsByRestaurant(restaurant.id),
    settingsService.getPublicRestaurantSettings(restaurant.id),
  ]);
  const stock = await productService.listPublicStockAvailability(restaurant, products);
  const unavailable = new Set(stock.filter((item) => !item.isAvailableHere).map((item) => item.productId));
  const whatsapp = restaurant.whatsapp.replace(/\D/g, "");
  return (
    <RestaurantThemeProvider>
      <LiveCheckoutGuest code={typeof qr === "string" ? qr : undefined} restaurantId={restaurant.id} restaurantName={restaurant.name}
        menuUrl={publicRestaurantPath(restaurantSlug)} whatsappUrl={whatsapp ? `https://wa.me/${whatsapp}` : undefined}
        products={products.filter((product) => !unavailable.has(product.id))} configuration={configuration}
        currency={settings?.currency ?? "BOB"} />
    </RestaurantThemeProvider>
  );
}
