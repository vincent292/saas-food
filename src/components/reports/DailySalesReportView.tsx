import { Download, Printer } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { reportDay, reportPaymentLabels, type DailySalesReport } from "@/lib/services/daily-sales-report.service";
import { formatMoney } from "@/lib/utils/money";

export function DailySalesReportView({ report, branches }: { report: DailySalesReport; branches: { id: string; name: string }[] }) {
  const params = new URLSearchParams({ date: report.date, restaurantId: report.branch.id });
  const pdfUrl = `/api/reports/daily?${params}`;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SectionTitle title="Cierre diario" description="Consulta por fecha. Los cobros se agrupan por hora de Bolivia." />
          <div className="flex flex-wrap gap-2">
            <a className={buttonClasses("secondary")} href={`${pdfUrl}&vista=1`} rel="noopener" target="_blank">
              <Printer aria-hidden className="h-4 w-4" /> Abrir para imprimir
            </a>
            <a className={buttonClasses()} href={pdfUrl}>
              <Download aria-hidden className="h-4 w-4" /> Descargar PDF
            </a>
          </div>
        </div>
        <form className="mt-5 grid gap-3 sm:flex sm:flex-wrap sm:items-end">
          {branches.length > 1 ? (
            <label className="grid min-w-0 gap-2 text-sm font-semibold">
              Sucursal
              <select className="min-h-11 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3" defaultValue={report.branch.id} name="restaurantId">
                {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </label>
          ) : <p className="pb-3 text-sm font-semibold">{report.branch.name}</p>}
          <label className="grid gap-2 text-sm font-semibold">
            Fecha
            <Input defaultValue={report.date} max={reportDay()} min="2000-01-01" name="date" required type="date" />
          </label>
          <Button type="submit" variant="secondary">Consultar</Button>
        </form>
      </Card>

      {report.totals.map(total => (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" key={total.currency}>
          {[
            ["Total cobrado", total.gross], ["QR confirmado", total.qr], ["Efectivo registrado", total.cash],
            ["Otros cobros", total.other], ["Reembolsos", total.refunds], ["Neto", total.net],
          ].map(([label, amount]) => (
            <Card key={label}>
              <p className="text-sm font-semibold text-[var(--muted)]">{label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{formatMoney(Number(amount), total.currency)}</p>
            </Card>
          ))}
        </div>
      ))}

      <Card>
        <SectionTitle title="Detalle por pedido" description={`${report.paidOrders} pedidos con cobro · ${report.pending} pendientes · ${report.cancelled} anulados`} />
        <p className="mt-2 text-sm text-[var(--muted)]">Incluye los cobros registrados en Yopido. Los pendientes muestran su estado actual.</p>
        {report.entries.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>{["Hora", "Pedido", "Canal", "Forma de pago", "Estado", "Monto"].map(label => <th className="px-2 py-3 last:text-right" key={label} scope="col">{label}</th>)}</tr>
              </thead>
              <tbody>
                {report.entries.map(entry => (
                  <tr className="border-b border-[var(--border)] last:border-0" key={`${entry.kind}:${entry.id}`}>
                    <td className="px-2 py-3 tabular-nums">{entry.time}</td>
                    <th className="px-2 py-3 font-semibold" scope="row">{entry.number}</th>
                    <td className="px-2 py-3">{entry.channel}</td>
                    <td className="px-2 py-3">{reportPaymentLabels[entry.method]}</td>
                    <td className="px-2 py-3">{entry.kind}</td>
                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">{formatMoney(entry.amount, entry.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="mt-4 rounded-lg bg-[var(--surface)] p-3 text-sm">Sin movimientos registrados para esta fecha.</p>}
      </Card>
    </div>
  );
}
