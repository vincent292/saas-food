import { notFound, redirect } from "next/navigation";
import { BankCheckoutPayment } from "@/components/orders/BankCheckoutPayment";
import { BrasaOrderLayout } from "@/components/public-menu/BrasaOrderLayout";
import { createAdminClient } from "@/lib/supabase/admin";
import { bankOrderPaymentService } from "@/lib/services/bank-qr.service";
import { restaurantService } from "@/lib/services/restaurant.service";
import { presentBrasaRestaurant } from "@/lib/utils/brasa-demo";
import { publicRestaurantPath } from "@/lib/utils/public-routes";
import { formatMoney } from "@/lib/utils/money";
export const dynamic = "force-dynamic";
export default async function PaymentPage({ params, searchParams }: {
  params: Promise<{ restaurantSlug: string; orderId: string }>; searchParams: Promise<{ token?: string }>;
}) {
  const [{ restaurantSlug, orderId }, { token }] = await Promise.all([params, searchParams]);
  if (!token || token.length < 20 || token.length > 256 || !/^[0-9a-f-]{36}$/i.test(orderId)) notFound();
  const restaurant = await restaurantService.getBySlug(restaurantSlug);
  const admin = createAdminClient();
  if (!restaurant || !admin) notFound();
  const { data: order } = await admin.from("orders").select("id,total,table_id,payment_method,payment_status,status,bank_payment_required,bank_checkout_hold,bank_schedule_hold,public_request_id")
    .eq("restaurant_id", restaurant.id).eq("id", orderId).eq("tracking_token", token).maybeSingle();
  if (!order) notFound();
  const submitted = order.payment_status === "paid" && !order.bank_checkout_hold && order.status !== "cancelled" && (order.bank_schedule_hold || order.status !== "pending");
  if (order.payment_method !== "qr" || !order.bank_payment_required || submitted) redirect(`${publicRestaurantPath(restaurantSlug, `pedido/${orderId}`)}?token=${encodeURIComponent(token)}`);
  const payment = await bankOrderPaymentService.get(orderId, token).catch(() => null);
  return <BrasaOrderLayout restaurant={restaurant}>
    <main data-brasa-payment="" className="mx-auto w-full max-w-xl px-4 pb-12 pt-6 sm:px-6">
      <p className="text-xs font-black uppercase tracking-widest text-[var(--muted)]">Pago seguro con QR</p>
      <h1 className="mt-3 text-2xl font-black text-[var(--text)] sm:text-3xl">Paga para enviar tu pedido</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{presentBrasaRestaurant(restaurant).name} · Total {formatMoney(Number(order.total), "BOB")}</p>
      {order.table_id ? <p className="mt-4 text-sm text-[var(--muted)]">Si necesitas ayuda, escanea el QR de tu mesa para llamar al mesero.</p> : null}
      <div className="mt-5"><BankCheckoutPayment orderId={orderId} token={token} restaurantSlug={restaurantSlug} requestId={order.public_request_id} initialPayment={payment} /></div>
    </main>
  </BrasaOrderLayout>;
}
