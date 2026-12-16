import type { CartSelection, LiveCart } from "./types";

export async function liveCheckoutRequest<T>(restaurantId: string, body?: object, staff = false): Promise<T> {
  const result = await fetch(`/api/live-checkout/${restaurantId}${staff ? "?staff=1" : ""}`, {
    cache: "no-store",
    ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || "Pedidos en vivo no está disponible.");
  return data as T;
}

export function addSelection(cart: LiveCart | null, selection: CartSelection): CartSelection[] {
  const items = cart?.items ?? [];
  const match = items.findIndex((item) => item.productId === selection.productId
    && item.variantId === selection.variantId && (item.notes ?? "") === (selection.notes ?? "")
    && [...item.optionIds].sort().join(",") === [...selection.optionIds].sort().join(","));
  return match === -1 ? [...items, selection] : items.map((item, index) =>
    index === match ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item);
}
