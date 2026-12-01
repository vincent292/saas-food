export type AppRole = "superadmin" | "restaurant_admin" | "cashier" | "kitchen" | "waiter";
export type RestaurantStatus = "active" | "inactive" | "suspended";
export type BusinessType =
  | "food"
  | "fashion"
  | "footwear"
  | "pharmacy"
  | "market"
  | "beauty"
  | "home"
  | "electronics"
  | "services"
  | "other";
export type PlanKey = "basic" | "pro" | "premium";
export type ModuleKey =
  | "public_menu"
  | "orders"
  | "table_qr"
  | "kitchen"
  | "cash"
  | "inventory"
  | "reports"
  | "multi_user";

export type RestaurantTheme = {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  navBackground: string;
  navText: string;
  success: string;
  warning: string;
  danger: string;
};

export type Restaurant = {
  id: string;
  name: string;
  slug: string;
  isPublic: boolean;
  description: string;
  status: RestaurantStatus;
  ownerUserId?: string;
  ownerName?: string;
  ownerEmail?: string;
  waiterLimit?: number;
  deactivatedAt?: string;
  deletedAt?: string;
  logoUrl: string;
  bannerUrl: string;
  primaryColor: string;
  secondaryColor: string;
  whatsapp: string;
  address: string;
  addressReference: string;
  city: string;
  businessType: BusinessType;
  publicCategory: string;
  latitude?: number;
  longitude?: number;
  mapsUrl: string;
  menuBackgroundImageUrl: string;
  publicBannerSize: "compact" | "standard" | "large";
  theme: RestaurantTheme;
  planKey?: PlanKey;
  activeModules?: ModuleKey[];
};

export type RestaurantSettings = {
  restaurantId: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  tableOrdersEnabled: boolean;
  inventoryEnabled: boolean;
  cashEnabled: boolean;
  kitchenEnabled: boolean;
  deliveryFee: number;
  deliveryQrPrepaymentEnabled: boolean;
  farDeliveryDistanceKm: number;
  freeDeliveryFrom: number;
  minOrderAmount: number;
  currency: string;
  invoiceEnabled: boolean;
  qrPaymentUrl: string;
  qrAccountName: string;
  qrAccountDocument: string;
  qrBankName: string;
  qrAccountType: string;
  qrCurrency: string;
  printFormat?: "thermal_58" | "thermal_80" | "large";
  autoPrintKitchen?: boolean;
  printLogo?: boolean;
};

export type RestaurantPrintConnector = {
  id: string;
  restaurantId: string;
  token: string;
  status: "token_active" | "linked";
  createdAt: string;
  linkedAt?: string;
  lastSeenAt?: string;
};

export type RestaurantDeliveryZone = {
  id: string;
  restaurantId: string;
  name: string;
  city: string;
  centerLatitude?: number;
  centerLongitude?: number;
  radiusKm: number;
  deliveryFee: number;
  minOrderAmount: number;
  isActive: boolean;
};

export type BusinessHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export type RestaurantAnnouncementType = "announcement" | "closure";

export type RestaurantAnnouncement = {
  id: string;
  restaurantId: string;
  type: RestaurantAnnouncementType;
  title: string;
  body: string;
  imageUrl: string;
  startsAt: string;
  endsAt?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SubscriptionPlan = {
  id: string;
  key: PlanKey;
  name: string;
  description: string;
  priceMonthly: number;
  additionalRestaurantPriceMonthly: number;
  maxRestaurants: number;
  maxUsersPerRestaurant: number;
  isActive: boolean;
  modules: ModuleKey[];
};

export type RestaurantSubscription = {
  id: string;
  restaurantId: string;
  planId: string;
  status: "trialing" | "active" | "past_due" | "cancelled";
  startsAt: string;
  endsAt?: string;
};

export type PlatformBillingCycle = {
  id: string;
  restaurantId: string;
  dueDate: string;
  proofUrl?: string;
  proofUploadedAt?: string;
  proofVerifiedAt?: string;
  proofVerifiedBy?: string;
  paidAt?: string;
  paidBy?: string;
  notes?: string;
};

export type PlatformBilling = {
  id: string;
  restaurantId: string;
  billingAnchorDate: string;
  nextDueDate: string;
  reminderDays: number;
  platformQrUrl?: string;
  platformQrNote?: string;
  currentCycle?: PlatformBillingCycle | null;
  planPriceMonthly?: number;
  isConfigured: boolean;
  isOverdue: boolean;
  isSuspendedForBilling: boolean;
  reminderStartsAt?: string;
  daysUntilDue?: number;
};

export type PlatformBillingAlert = {
  showModal: boolean;
  tone: "warning" | "danger";
  title: string;
  body: string;
  actionHref: string;
  actionLabel: string;
  dueDate?: string;
};

export type OwnerChangeRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export type RestaurantOwnerChangeRequest = {
  id: string;
  restaurantId: string;
  requestedBy: string;
  currentOwnerName?: string;
  currentOwnerEmail?: string;
  requestedOwnerName: string;
  requestedOwnerEmail: string;
  reason?: string;
  eligibleAt: string;
  status: OwnerChangeRequestStatus;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  resolutionNotes?: string;
  createdAt: string;
};

export type OwnerChangePolicy = {
  approvedCount: number;
  cooldownDays: number;
  nextAllowedAt?: string;
  canRequestNow: boolean;
};
