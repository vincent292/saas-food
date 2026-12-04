import "server-only";

import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { reportPaymentLabels, type DailySalesReport } from "./daily-sales-report.service";

const [width, height] = [595.28, 841.89];
const margin = 44;
const contentWidth = width - 2 * margin;
const ink = rgb(0.11, 0.15, 0.23);
const muted = rgb(0.30, 0.35, 0.43);
const line = rgb(0.86, 0.89, 0.93);
const band = rgb(0.95, 0.97, 0.99);
const blue = rgb(0.11, 0.28, 0.60);
const money = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function dailySalesReportPdf(report: DailySalesReport) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const chars = new Set(regular.getCharacterSet());
  pdf.setTitle(`Cierre diario · ${report.date}`);
  pdf.setCreator("Yopido");

  function printableText(value: string) {
    return [...value.normalize("NFC")].map(char => chars.has(char.codePointAt(0)!) ? char : " ").join("").trim();
  }

  function text(page: PDFPage, value: string, x: number, y: number, options: { size?: number; font?: PDFFont; color?: typeof ink; max?: number; right?: boolean } = {}) {
    const { size = 10, font = regular, color = ink, max = contentWidth, right = false } = options;
    let printable = printableText(value);
    if (font.widthOfTextAtSize(printable, size) > max) {
      while (printable && font.widthOfTextAtSize(`${printable}…`, size) > max) printable = printable.slice(0, -1);
      printable += "…";
    }
    page.drawText(printable, { x: right ? x - font.widthOfTextAtSize(printable, size) : x, y, size, font, color });
  }

  function newPage(first: boolean) {
    const page = pdf.addPage([width, height]);
    text(page, "YOPIDO", margin, height - 54, { font: bold, color: blue });
    text(page, "Cierre diario", margin, height - 86, { font: bold, size: first ? 27 : 20 });
    text(page, report.branch.name, margin, height - 108, { font: bold, max: 330 });
    text(page, `${report.date.split("-").reverse().join("/")} · Hora de Bolivia`, width - margin, height - 108, { color: muted, right: true });
    page.drawLine({ start: { x: margin, y: height - 124 }, end: { x: width - margin, y: height - 124 }, color: line, thickness: 1 });
    return page;
  }

  let page = newPage(true);
  let y = height - 153;

  for (const total of report.totals) {
    const metrics = [
      ["Total cobrado", total.gross], ["QR confirmado", total.qr], ["Efectivo", total.cash],
      ["Otros cobros", total.other], ["Reembolsos", total.refunds], ["Neto", total.net],
    ] as const;
    text(page, total.currency, margin, y, { size: 9, font: bold, color: blue });
    y -= 22;
    for (let i = 0; i < metrics.length; i++) {
      const [label, value] = metrics[i];
      const x = margin + (i % 3) * (contentWidth / 3);
      const top = y - Math.floor(i / 3) * 44;
      text(page, label, x, top, { size: 10, color: muted });
      text(page, money.format(value), x, top - 18, { size: 15, font: bold, max: contentWidth / 3 - 10 });
    }
    y -= 90;
  }

  text(page, `${report.paidOrders} pedidos con cobro  ·  ${report.pending} pendientes  ·  ${report.cancelled} anulados`, margin, y, { size: 10, font: bold });
  y -= 18;
  text(page, "Incluye los cobros registrados en Yopido. Los pendientes muestran su estado actual.", margin, y, { size: 9, color: muted });
  y -= 35;

  function tableHeader(current: PDFPage, top: number) {
    text(current, "Detalle por pedido", margin, top, { font: bold, size: 15 });
    current.drawRectangle({ x: margin, y: top - 30, width: contentWidth, height: 20, color: band });
    const columns = ["Hora", "Pedido", "Canal", "Método", "Estado"];
    const starts = [0, 48, 152, 270, 359];
    columns.forEach((value, index) => text(current, value, margin + starts[index] + 5, top - 24, { font: bold, size: 9 }));
    text(current, "Monto", width - margin - 5, top - 24, { font: bold, size: 9, right: true });
    return top - 46;
  }

  y = tableHeader(page, y);
  if (!report.entries.length) text(page, "Sin movimientos registrados para esta fecha.", margin + 5, y, { color: muted });

  report.entries.forEach((entry, index) => {
    const numberLines: string[] = [];
    let numberLine = "";
    for (const char of printableText(entry.number)) {
      if (regular.widthOfTextAtSize(numberLine + char, 9) > 98) {
        numberLines.push(numberLine);
        numberLine = "";
      }
      numberLine += char;
    }
    numberLines.push(numberLine);
    const rowHeight = 19 + 12 * (numberLines.length - 1);
    if (y - rowHeight < 49) {
      page = newPage(false);
      y = tableHeader(page, height - 154);
    }
    if (index % 2 === 0) page.drawRectangle({ x: margin, y: y + 14 - rowHeight, width: contentWidth, height: rowHeight, color: band });
    text(page, entry.time, margin + 5, y, { size: 9 });
    numberLines.forEach((number, lineIndex) => text(page, number, margin + 53, y - 12 * lineIndex, { size: 9, max: 98 }));
    text(page, entry.channel, margin + 157, y, { size: 9, max: 112 });
    text(page, reportPaymentLabels[entry.method], margin + 275, y, { size: 9, max: 83 });
    text(page, entry.kind, margin + 364, y, { size: 9, max: 68 });
    text(page, `${entry.currency} ${money.format(entry.amount)}`, width - margin - 5, y, { size: 9, max: 76, right: true });
    y -= rowHeight;
  });

  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    current.drawLine({ start: { x: margin, y: 52 }, end: { x: width - margin, y: 52 }, color: line, thickness: 1 });
    text(current, "Cierre diario de ventas", margin, 36, { color: muted, size: 9 });
    text(current, `${index + 1} / ${pages.length}`, width - margin, 36, { color: muted, size: 9, right: true });
  });

  return pdf.save();
}
