export type CartSelection = {
  productId: string;
  variantId?: string;
  optionIds: string[];
  quantity: number;
  notes?: string;
};

export type LiveItem = CartSelection & {
  name: string;
  price: number;
  details?: string;
};

export type LiveCart = {
  id: string;
  code: string;
  name: string;
  status: "building" | "ready" | "reviewed" | "confirmed" | "awaiting_payment" | "completed" | "cancelled";
  version: number;
  items: LiveItem[];
  total: number;
  lastActivity: string;
  expiresAt: string;
  topic?: string;
  orderId?: string;
};

export type LiveSettings = {
  enabled: boolean;
  radius: number;
  capacity: number;
  idle: number;
  timezone: string;
  cutoff: string;
};

export type LivePayment = { status: string; image?: string | null; applicationState?: string; verificationPending?: boolean };
