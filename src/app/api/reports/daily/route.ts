import { z } from "zod";
import { dailySalesReportPdf } from "@/lib/services/daily-sales-report-pdf";
import { getDailySalesReport } from "@/lib/services/daily-sales-report.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const restaurantId = z.string().uuid().safeParse(params.get("restaurantId"));
  if (!restaurantId.success) return new Response(null, { status: 404, headers });
  try {
    const report = await getDailySalesReport(restaurantId.data, params.get("date") ?? undefined);
    if (!report) return new Response(null, { status: 404, headers });
    const bytes = await dailySalesReportPdf(report);
    const disposition = params.get("vista") === "1" ? "inline" : "attachment";
    const slug = report.branch.slug.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 80);
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="cierre-diario-${slug}-${report.date}.pdf"`,
        ...headers,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json({ error: "No se pudo generar el reporte diario." }, { status: 503, headers });
  }
}
