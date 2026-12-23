import { z } from "zod";
import { requireWhatsAppManager } from "@/lib/services/whatsapp-connection.service";
import { whatsappCrmService } from "@/lib/services/whatsapp-crm.service";

export async function GET(request: Request) {
  const result = z.string().uuid().safeParse(new URL(request.url).searchParams.get("restaurantId"));
  const headers = { "Cache-Control": "private, no-store" };
  if (!result.success) return Response.json({ error: "invalid_restaurant" }, { status: 400, headers });
  try {
    await requireWhatsAppManager(result.data);
  } catch {
    return Response.json({ error: "forbidden" }, { status: 403, headers });
  }
  try {
    const workspace = await whatsappCrmService.getWorkspace(result.data);
    return Response.json(workspace.usage, { headers });
  } catch {
    return Response.json({ error: "usage_unavailable" }, { status: 503, headers });
  }
}
