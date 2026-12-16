import { buttonClasses } from "@/components/ui/Button";
import type { LivePayment } from "@/lib/live-checkout/types";

export function LiveCheckoutPayment({ payment }: { payment?: LivePayment }) {
  if (payment?.applicationState === "review") return <p role="status">El pago necesita revisión de caja.</p>;
  if (payment?.status === "paid") return <p role="status">Pago recibido. Estamos confirmando el pedido.</p>;
  if (payment?.image && /^data:image\/(png|jpeg);base64,/.test(payment.image)) {
    return (
      <div className="space-y-2">
        {/* Banco Económico returns the payment QR as a data URL. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="h-52 w-52 max-w-full rounded-lg border border-[var(--border)] bg-white p-2" width={208} height={208} src={payment.image} alt="QR de pago de Banco Económico" />
        <a className={buttonClasses("secondary")} href={payment.image} download={payment.image.startsWith("data:image/png") ? "yopido-pago-qr.png" : "yopido-pago-qr.jpg"}>Descargar QR</a>
      </div>
    );
  }
  if (payment?.status === "expired") return <p role="status">El QR venció. Consulta en caja si el pago sigue pendiente.</p>;
  if (payment?.status === "review" || payment?.status === "unknown") {
    return <p role="status">Estamos verificando el estado con el banco.</p>;
  }
  return <p role="status">Esperando el QR de pago.</p>;
}
