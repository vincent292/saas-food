import { notFound } from "next/navigation";
import { OwnerLayout, getOwnerLayoutContext } from "@/components/layout/OwnerLayout";
import { DailySalesReportView } from "@/components/reports/DailySalesReportView";
import { Card } from "@/components/ui/Card";
import { getDailySalesReport } from "@/lib/services/daily-sales-report.service";

const active = "/dueno/reportes";

export default async function OwnerDailySalesReport({ searchParams }: {
  searchParams: Promise<{ restaurantId?: string; date?: string }>;
}) {
  const [{ restaurantId, date }, { ownerMemberships }] = await Promise.all([searchParams, getOwnerLayoutContext({ active })]);
  const branches = ownerMemberships.map(({ restaurant }) => restaurant);
  const branch = restaurantId === undefined ? branches[0] : branches.find(item => item.id === restaurantId);
  if (restaurantId && !branch) notFound();
  const report = branch ? await getDailySalesReport(branch.id, date) : null;
  if (branch && !report) notFound();

  return (
    <OwnerLayout active={active} memberships={ownerMemberships} title="Cierre diario">
      {report ? <DailySalesReportView branches={branches} report={report} /> : <Card>No hay sucursales activas para consultar.</Card>}
    </OwnerLayout>
  );
}
