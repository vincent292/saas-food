import { notFound } from "next/navigation";
import { RestaurantThemeProvider } from "@/components/restaurant/RestaurantThemeProvider";
import { presentBrasaProducts, presentBrasaRestaurant } from "@/lib/utils/brasa-demo";
import { readBrasaTheme } from "@/lib/utils/brasa-theme.server";
import { TableOrderClient } from "@/components/tables/TableOrderClient";
import { categoryService } from "@/lib/services/category.service";
import { productService } from "@/lib/services/product.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { tableService } from "@/lib/services/table.service";
import { bankOrderPaymentService } from "@/lib/services/bank-qr.service";

export default async function TableOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string; tableCode: string }>;
  searchParams: Promise<{ error?: string; estilo?: string }>;
}) {
  const [{ restaurantSlug, tableCode }, { error, estilo }] = await Promise.all([params, searchParams]);
  const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);

  if (!restaurant) {
    notFound();
  }

  const table = await tableService.getByCode(restaurant.id, decodeURIComponent(tableCode));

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
      <TableOrderClient bankQrAvailable={bankQrAvailable} categories={categories} configuration={configuration} initialTheme={theme} orderError={error} products={theme ? presentBrasaProducts(products) : products} restaurant={presentBrasaRestaurant(restaurant)} stockAvailability={stockAvailability} settings={settings} table={table} tableAccessKey={table.code} />
    </RestaurantThemeProvider>
  );
}
