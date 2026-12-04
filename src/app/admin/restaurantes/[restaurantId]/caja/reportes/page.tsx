import Link from "next/link";
import { notFound } from "next/navigation";
import { DailySalesReportView } from "@/components/reports/DailySalesReportView";
import { buttonClasses } from "@/components/ui/Button";
import { getDailySalesReport } from "@/lib/services/daily-sales-report.service";

export default async function BranchDailySalesReport({ params, searchParams }: {
  params: Promise<{ restaurantId: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const [{ restaurantId }, { date }] = await Promise.all([params, searchParams]);
  const report = await getDailySalesReport(restaurantId, date);
  if (!report) notFound();

  return (
    <div className="space-y-4">
      <Link className={buttonClasses("ghost")} href={`/admin/restaurantes/${report.branch.id}/caja?tab=reportes`}>Volver a caja</Link>
      <DailySalesReportView branches={[report.branch]} report={report} />
    </div>
  );
}
