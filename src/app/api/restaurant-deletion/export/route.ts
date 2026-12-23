import { z } from "zod";
import { deletionActor, deletionAdmin, previewDeletion } from "@/lib/services/restaurant-deletion.service";

export async function GET(request: Request) {
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return new Response("Solicitud inválida", { status: 400 });
  const restaurantId = id.data;
  try {
    const actor = await deletionActor();
    await previewDeletion(id.data, actor.id);
    const admin = deletionAdmin();
    // Paginate explicitly so large histories are never silently truncated.
    const fields = {
      orders: "id,order_number,order_type,status,payment_status,payment_method,subtotal,delivery_fee,discount_total,total,created_at,invoice_number,invoice_issued_at",
      cash_sessions: "id,status,opening_amount,expected_amount,counted_amount,difference_amount,opened_at,closed_at",
      cash_movements: "id,cash_session_id,order_id,type,payment_method,amount,created_at",
    } as const;
    async function collect(table: keyof typeof fields) {
      const rows: unknown[] = [];
      for (let offset = 0;; offset += 500) {
        const result = await admin.from(table).select(fields[table]).eq("restaurant_id", restaurantId).order("id").range(offset, offset + 499);
        if (result.error) throw result.error;
        rows.push(...result.data);
        if (result.data.length < 500) return rows;
      }
    }
    const [orders, cashSessions, cashMovements] = await Promise.all([collect("orders"), collect("cash_sessions"), collect("cash_movements")]);
    return new Response(JSON.stringify({ restaurantId: id.data, orders, cashSessions, cashMovements }, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="historial-${id.data}.json"`, "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("Acceso denegado o exportación no disponible", { status: 403 });
  }
}
