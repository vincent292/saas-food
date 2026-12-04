import { notFound } from "next/navigation";
import { RestaurantThemeProvider } from "@/components/restaurant/RestaurantThemeProvider";
import { presentBrasaProducts, presentBrasaRestaurant } from "@/lib/utils/brasa-demo";
import { readBrasaTheme } from "@/lib/utils/brasa-theme.server";
import { TableOrderClient } from "@/components/tables/TableOrderClient";
import { categoryService } from "@/lib/services/category.service";
import { productService } from "@/lib/services/product.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { getTableByAccessKey } from "@/lib/services/table-service.service";
import { bankOrderPaymentService } from "@/lib/services/bank-qr.service";

export default async function TableOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string; tableCode: string }>;
  searchParams: Promise<{ error?: string; estilo?: string; acceso?: string }>;
}) {
  const [{ restaurantSlug, tableCode }, { error, estilo, acceso }] = await Promise.all([params, searchParams]);
  const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);

  if (!restaurant) {
    notFound();
  }

  const key = acceso ?? tableCode;
  const table = await getTableByAccessKey(restaurant.id, key);
  if (table && acceso && table.code !== tableCode) notFound();

  if (!table) {
    notFound();
  }

  const [categories, products, settings, configuration] = await Promise.all([
    categoryService.listPublicByRestaurant(restaurant.id),
    productService.listPublicAvailableByRestaurant(restaurant.id),
    restaurantService.getPublicSettings(restaurant.id),
    productService.listPublicConfigurationsByRestaurant(restaurant.id),
  ]);
  const theme = await readBrasaTheme(restaurant.slug, estilo);
  const [bankQrAvailable, stockAvailability] = await Promise.all([
    bankOrderPaymentService.availableForRestaurant(restaurant.id, settings?.currency),
    theme ? productService.listPublicStockAvailability(restaurant, products) : Promise.resolve([]),
  ]);

  return (
    <RestaurantThemeProvider>
      <TableOrderClient bankQrAvailable={bankQrAvailable} categories={categories} configuration={configuration} initialTheme={theme} orderError={error} products={theme ? presentBrasaProducts(products) : products} restaurant={presentBrasaRestaurant(restaurant)} stockAvailability={stockAvailability} settings={settings} table={{ id: table.id, restaurantId: table.restaurant_id, name: table.name, code: table.code, status: table.status, capacity: table.capacity, isActive: table.is_active }} tableAccessKey={key} />
    </RestaurantThemeProvider>
  );
}
