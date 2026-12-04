import { notFound } from "next/navigation";
import { TableManagementClient } from "@/components/tables/TableManagementClient";
import { TableServiceInbox } from "@/components/tables/TableServiceInbox";
import { createClient } from "@/lib/supabase/server";
import { hasRestaurantModule } from "@/lib/modules";
import { restaurantService } from "@/lib/services/restaurant.service";
import { tableService } from "@/lib/services/table.service";

export default async function TablesPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantId: string }>;
  searchParams: Promise<{ created?: string; updated?: string; deleted?: string; error?: string }>;
}) {
  const [{ restaurantId }, status] = await Promise.all([params, searchParams]);
  const restaurant = await restaurantService.getById(restaurantId);

  if (!restaurant || !hasRestaurantModule(restaurant, "table_qr")) {
    notFound();
  }

  const tables = await tableService.listByRestaurant(restaurant.id);

  const supabase = await createClient();
  const { data: keys } = tables.length
    ? await supabase.from("table_qr_keys").select("table_id,key").in("table_id", tables.map(table => table.id))
    : { data: [] };
  const tableQrKeys = Object.fromEntries((keys ?? []).map(row => [row.table_id, row.key]));

  return <div className="space-y-4"><TableServiceInbox restaurantId={restaurant.id} /><TableManagementClient restaurant={restaurant} status={status} tables={tables} tableQrKeys={tableQrKeys} /></div>;
}
