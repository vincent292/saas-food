import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { GroupOrderSessionClient, type GroupOrderItemView, type GroupOrderParticipantView, type GroupOrderSessionView } from "@/components/group-orders/GroupOrderSessionClient";
import { BrasaOrderSurface } from "@/components/public-menu/BrasaOrderLayout";
import { presentBrasaProducts, presentBrasaRestaurant } from "@/lib/utils/brasa-demo";
import { readBrasaTheme } from "@/lib/utils/brasa-theme.server";
import { categoryService } from "@/lib/services/category.service";
import { productService } from "@/lib/services/product.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { settingsService } from "@/lib/services/settings.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ProductConfigMap } from "@/components/public-menu/PublicRestaurantOrderClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const getGroupOrderCatalog = unstable_cache(
  async (restaurantId: string) => {
    const [categories, products, configuration] = await Promise.all([
      categoryService.listPublicByRestaurant(restaurantId),
      productService.listPublicAvailableByRestaurant(restaurantId),
      productService.listPublicConfigurationsByRestaurant(restaurantId),
    ]);

    return { categories, products, configuration };
  },
  ["group-order-catalog-v1"],
  { revalidate: 60 },
);

export default async function GroupOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string; sessionToken: string }>;
  searchParams: Promise<{ host?: string; participant?: string; error?: string; local?: string; estilo?: string }>;
}) {
  const [{ restaurantSlug, sessionToken }, query] = await Promise.all([params, searchParams]);
  const restaurant = await restaurantService.getPublicBySlug(restaurantSlug);

  if (!restaurant) {
    notFound();
  }

  const admin = createAdminClient();
  if (!admin) {
    notFound();
  }

  const { data: sessionRow } = await admin
    .from("group_order_sessions")
    .select("*")
    .eq("restaurant_id", restaurant.id)
    .eq("public_token", sessionToken)
    .maybeSingle();

  if (!sessionRow) {
    notFound();
  }

  const selectedCatalogRestaurant = sessionRow.multisite_enabled && query.local
    ? await restaurantService.getPublicBySlug(query.local)
    : restaurant;
  const catalogRestaurant = selectedCatalogRestaurant?.status === "active" ? selectedCatalogRestaurant : restaurant;

  const [catalog, participantRows, itemRows, settings, deliveryZones, multisiteRestaurants] = await Promise.all([
    getGroupOrderCatalog(catalogRestaurant.id),
    admin.from("group_order_participants").select("*").eq("session_id", sessionRow.id).order("created_at", { ascending: true }),
    admin.from("group_order_items").select("*").eq("session_id", sessionRow.id).order("created_at", { ascending: true }),
    settingsService.getPublicRestaurantSettings(restaurant.id),
    restaurantService.listPublicDeliveryZones(restaurant.id),
    sessionRow.multisite_enabled ? restaurantService.listPublicDirectoryRestaurants() : Promise.resolve([restaurant]),
  ]);
  const stockAvailability = await productService.listPublicStockAvailability(catalogRestaurant, catalog.products);
  const itemRestaurantIds = Array.from(new Set((itemRows.data ?? []).map((item) => item.restaurant_id)));
  const { data: itemRestaurants } = itemRestaurantIds.length
    ? await admin.from("restaurants").select("id,name,slug").in("id", itemRestaurantIds)
    : { data: [] };
  const itemRestaurantById = new Map((itemRestaurants ?? []).map((itemRestaurant) => [itemRestaurant.id, itemRestaurant]));
  const rawParticipants = participantRows.data ?? [];
  const currentParticipant = query.participant
    ? rawParticipants.find((participant) => participant.participant_token === query.participant)
    : undefined;
  const validatedHostAccessToken = query.host === sessionRow.host_access_token ? query.host : undefined;
  let submittedOrderTrackingToken: string | undefined;
  let submittedRestaurantSlug: string | undefined;
  let submittedMultisiteOrderTrackingToken: string | undefined;
  if (sessionRow.submitted_order_id && (validatedHostAccessToken || currentParticipant)) {
    const { data: submittedOrder } = await admin
      .from("orders")
      .select("tracking_token,restaurant_id")
      .eq("id", sessionRow.submitted_order_id)
      .maybeSingle();
    submittedOrderTrackingToken = submittedOrder?.tracking_token ?? undefined;
    if (submittedOrder) {
      const { data: submittedRestaurant } = await admin.from("restaurants").select("slug").eq("id", submittedOrder.restaurant_id).maybeSingle();
      submittedRestaurantSlug = submittedRestaurant?.slug;
    }
  }
  if (sessionRow.submitted_multisite_order_id && (validatedHostAccessToken || currentParticipant)) {
    const { data: submittedMultisiteOrder } = await admin
      .from("multisite_orders")
      .select("tracking_token")
      .eq("id", sessionRow.submitted_multisite_order_id)
      .maybeSingle();
    submittedMultisiteOrderTrackingToken = submittedMultisiteOrder?.tracking_token ?? undefined;
  }
  const participants = rawParticipants.map<GroupOrderParticipantView>((participant) => {
    const canSeePrivateFields = Boolean(validatedHostAccessToken || participant.id === currentParticipant?.id);
    return {
    id: participant.id,
    displayName: participant.display_name,
    phone: canSeePrivateFields ? (participant.phone ?? undefined) : undefined,
    role: participant.role,
    paymentStatus: participant.payment_status,
    paymentReceiptUrl: canSeePrivateFields ? (participant.payment_receipt_url ?? undefined) : undefined,
    paymentReceiptUploadedAt: canSeePrivateFields ? (participant.payment_receipt_uploaded_at ?? undefined) : undefined,
    };
  });
  const items = (itemRows.data ?? []).map<GroupOrderItemView>((item) => ({
    id: item.id,
    participantId: item.participant_id,
    restaurantId: item.restaurant_id,
    restaurantName: itemRestaurantById.get(item.restaurant_id)?.name ?? "Local",
    productName: item.product_name,
    unitPrice: Number(item.unit_price),
    quantity: item.quantity,
    subtotal: Number(item.subtotal),
    notes: item.notes ?? undefined,
  }));
  // eslint-disable-next-line react-hooks/purity
  const deadlinePassed = new Date(sessionRow.expires_at).getTime() <= Date.now();
  const expired = deadlinePassed && !sessionRow.bank_funding_confirmed;
  const sessionStatus =
    expired && sessionRow.status !== "submitted" && sessionRow.status !== "cancelled"
      ? "expired"
      : sessionRow.bank_payments && sessionRow.bank_funding_confirmed && deadlinePassed && sessionRow.status === "open" ? "locked" : sessionRow.status;
  const session: GroupOrderSessionView = {
    bankPayments: sessionRow.bank_payments,
    id: sessionRow.id,
    publicToken: sessionRow.public_token,
    hostName: sessionRow.host_name,
    hostPhone: sessionRow.host_phone ?? undefined,
    collectMode: sessionRow.collect_mode,
    hostQrUrl: sessionRow.host_qr_url ?? undefined,
    multisiteEnabled: Boolean(sessionRow.multisite_enabled),
    multisiteRadiusKm: Number(sessionRow.multisite_radius_km ?? 3),
    multisiteMaxPickups: Number(sessionRow.multisite_max_pickups ?? 3),
    status: sessionStatus,
    expiresAt: sessionRow.expires_at,
    submittedOrderId: sessionRow.submitted_order_id ?? undefined,
    submittedOrderTrackingToken,
    submittedRestaurantSlug,
    submittedMultisiteOrderId: sessionRow.submitted_multisite_order_id ?? undefined,
    submittedMultisiteOrderTrackingToken,
    subtotal: Number(sessionRow.subtotal),
    deliveryFee: Number(sessionRow.delivery_fee),
    total: Number(sessionRow.total),
  };
  const configByProduct: ProductConfigMap = {};
  for (const product of catalog.products) {
    configByProduct[product.id] = {
      variants: catalog.configuration.variants.filter((variant) => variant.productId === product.id && variant.isActive),
      optionGroups: catalog.configuration.optionGroups
        .filter((group) => group.productId === product.id && group.isActive)
        .map((group) => ({ ...group, options: group.options.filter((option) => option.isActive) })),
    };
  }

  const theme = session.multisiteEnabled ? undefined : await readBrasaTheme(restaurant.slug, query.estilo);
  return (
    <BrasaOrderSurface theme={theme}>
      <GroupOrderSessionClient
        categories={catalog.categories}
        catalogRestaurant={theme ? presentBrasaRestaurant(catalogRestaurant) : catalogRestaurant}
        configuration={configByProduct}
        currentParticipantId={currentParticipant?.id}
        initialHostAccessToken={validatedHostAccessToken}
        initialParticipantToken={currentParticipant ? query.participant : undefined}
        items={items}
        orderError={query.error}
        participants={participants}
        products={theme ? presentBrasaProducts(catalog.products) : catalog.products}
        demoTheme={theme}
        restaurant={theme ? presentBrasaRestaurant(restaurant) : restaurant}
        multisiteRestaurants={multisiteRestaurants.filter((candidate) => candidate.latitude != null && candidate.longitude != null)}
        session={session}
        settings={settings}
        deliveryZones={deliveryZones}
        stockAvailability={stockAvailability}
      />
    </BrasaOrderSurface>
  );
}
