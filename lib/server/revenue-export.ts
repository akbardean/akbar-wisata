import "server-only";
import ExcelJS from "exceljs";
import type { RevenueReport, RevenueTransaction } from "@/lib/revenue-report";
import { tipeLabel } from "@/lib/utils";

/**
 * Helper ekspor laporan pendapatan (server-only).
 - XLSX memakai exceljs: angka sebagai angka, tanggal sebagai tanggal asli.
 - CSV memakai titik koma, BOM UTF-8, dan CRLF agar rapi di Excel Indonesia.
 */

export const MAX_EXPORT_ROWS = 50_000;
export const RPC_PAGE_SIZE = 5_000;

const MONEY_FORMAT = "#,##0";
const DATE_FORMAT = "dd/mm/yyyy hh:mm";
const TEXT_FORMAT = "@";
const HEADER_FILL = "FF065F46"; // hijau tua tema admin
const HEADER_FONT = "FFFFFFFF";

const CSV_HEADERS = [
  "Kode Pesanan",
  "Tanggal Bayar",
  "Pemesan",
  "Jenis",
  "Layanan",
  "Total",
  "Diskon",
  "Metode Pembayaran",
  "Status Refund",
];

export interface ExportMeta {
  from: string;
  to: string;
  type: string;
  truncated?: boolean;
  totalRows?: number;
}

/** Cegah formula injection pada nilai teks (CSV maupun XLSX). */
export function safeText(value: string | null | undefined): string {
  const text = String(value ?? "");
  // Tanda tunggal seperti "-" bukan rumus; tidak perlu diawali apostrof.
  return text.length > 1 && /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function csvCell(value: string | number): string {
  const text =
    typeof value === "number" ? String(value) : safeText(String(value ?? ""));
  const needsQuote = /[",;\r\n]/.test(text) || text !== text.trim();
  const escaped = text.replace(/"/g, '""');
  return needsQuote ? `"${escaped}"` : escaped;
}

/** CSV dengan pemisah ';', BOM UTF-8, escape kutip benar, dan CRLF. */
export function toRevenueCsv(rows: RevenueTransaction[]): string {
  const lines = [CSV_HEADERS.map((header) => csvCell(header)).join(";")];
  for (const row of rows) {
    lines.push(
      [
        row.orderId,
        row.paidAt.replace("T", " ").slice(0, 19),
        row.customer,
        tipeLabel(row.type),
        row.itemName,
        row.amount,
        row.discount,
        row.paymentMethod,
        row.refundStatus || "-",
      ]
        .map(csvCell)
        .join(";"),
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** Ubah "YYYY-MM-DDTHH:MM:SS+07:00" menjadi Date dengan jam dinding WIB. */
function wibDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(
    value,
  );
  if (!match) return null;
  const date = new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6] ?? 0),
    ),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function styleHeader(sheet: ExcelJS.Worksheet, columns: number) {
  const row = sheet.getRow(1);
  for (let column = 1; column <= columns; column += 1) {
    const cell = row.getCell(column);
    cell.font = { bold: true, color: { argb: HEADER_FONT } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEADER_FILL },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
  }
  row.height = 22;
  sheet.views = [{ state: "frozen", ySplit: 1 }];
}

function finishSheet(sheet: ExcelJS.Worksheet, columns: number) {
  styleHeader(sheet, columns);
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, sheet.rowCount), column: columns },
  };

  // ExcelJS tidak punya auto-fit; hitung lebar dari isi tiap kolom.
  for (let column = 1; column <= columns; column += 1) {
    let longest = 0;
    sheet.getColumn(column).eachCell({ includeEmpty: false }, (cell) => {
      const value = cell.value;
      let length: number;
      if (value instanceof Date) length = 16;
      else if (typeof value === "number") {
        length = String(Math.round(value)).length + 3;
      } else {
        length = String(value ?? "").length;
      }
      longest = Math.max(longest, length);
    });
    sheet.getColumn(column).width = Math.min(Math.max(longest + 2, 12), 48);
  }
}

function moneyCell(cell: ExcelJS.Cell, value: number) {
  cell.value = value;
  cell.numFmt = MONEY_FORMAT;
  cell.alignment = { horizontal: "right" };
}

function textCell(cell: ExcelJS.Cell, value: string | number | null | undefined) {
  cell.value = safeText(String(value ?? ""));
  cell.numFmt = TEXT_FORMAT;
}

function numberCell(cell: ExcelJS.Cell, value: number) {
  cell.value = value;
  cell.numFmt = "#,##0";
}

function typeLabel(type: string): string {
  return tipeLabel(type);
}

/** Susun workbook XLSX tiga sheet: Ringkasan, Transaksi, Per Bulan. */
export async function buildRevenueXlsx(
  report: RevenueReport,
  rows: RevenueTransaction[],
  meta: ExportMeta,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Akbar Wisata";

  const summary = report.summary;
  const typeLabelText =
    meta.type === "all" ? "Semua jenis" : typeLabel(meta.type);

  // ---- Sheet 1: Ringkasan ----
  const sheetRingkasan = workbook.addWorksheet("Ringkasan");
  sheetRingkasan.addRow(["Field", "Nilai"]);

  const summaryRows: {
    label: string;
    value: string | number;
    kind: "text" | "money" | "number";
  }[] = [
    { label: "Periode", value: `${meta.from} s/d ${meta.to}`, kind: "text" },
    { label: "Jenis", value: typeLabelText, kind: "text" },
    { label: "Total Pendapatan", value: summary.total, kind: "money" },
    {
      label: "Jumlah Pesanan Terbayar",
      value: summary.orders,
      kind: "number",
    },
    { label: "Rata-rata Nilai Pesanan", value: summary.avgOrder, kind: "money" },
    {
      label: "Total Diskon Diberikan",
      value: summary.discountTotal,
      kind: "money",
    },
    { label: "Total Refund", value: summary.refundTotal, kind: "money" },
    { label: "Pendapatan Bersih", value: summary.net, kind: "money" },
  ];
  if (meta.truncated) {
    summaryRows.push({
      label: "Catatan",
      value: `Ekspor dibatasi ${MAX_EXPORT_ROWS.toLocaleString("id-ID")} baris dari ${(meta.totalRows ?? 0).toLocaleString("id-ID")} transaksi.`,
      kind: "text",
    });
  }

  for (const item of summaryRows) {
    const row = sheetRingkasan.addRow([item.label, item.value]);
    const valueCell = row.getCell(2);
    if (item.kind === "money") moneyCell(valueCell, Number(item.value));
    else if (item.kind === "number") numberCell(valueCell, Number(item.value));
    else textCell(valueCell, String(item.value));
    row.getCell(1).font = { bold: true };
  }
  finishSheet(sheetRingkasan, 2);

  // ---- Sheet 2: Transaksi ----
  const sheetTransaksi = workbook.addWorksheet("Transaksi");
  sheetTransaksi.addRow(CSV_HEADERS.slice(0, 8));
  for (const row of rows) {
    const sheetRow = sheetTransaksi.addRow([]);
    textCell(sheetRow.getCell(1), row.orderId);
    const date = wibDate(row.paidAt);
    if (date) {
      sheetRow.getCell(2).value = date;
      sheetRow.getCell(2).numFmt = DATE_FORMAT;
    } else {
      textCell(sheetRow.getCell(2), row.paidAt);
    }
    textCell(sheetRow.getCell(3), row.customer);
    textCell(sheetRow.getCell(4), typeLabel(row.type));
    textCell(sheetRow.getCell(5), row.itemName);
    moneyCell(sheetRow.getCell(6), row.amount);
    moneyCell(sheetRow.getCell(7), row.discount);
    textCell(sheetRow.getCell(8), row.paymentMethod);
  }
  finishSheet(sheetTransaksi, 8);

  // ---- Sheet 3: Per Bulan (opsional) ----
  if (report.months.length > 0) {
    const sheetBulanan = workbook.addWorksheet("Per Bulan");
    sheetBulanan.addRow([
      "Bulan",
      "Pendapatan",
      "Jumlah Pesanan",
      "Diskon",
      "Refund",
      "Pendapatan Bersih",
    ]);
    for (const month of report.months) {
      const sheetRow = sheetBulanan.addRow([]);
      textCell(sheetRow.getCell(1), month.month);
      moneyCell(sheetRow.getCell(2), month.total);
      numberCell(sheetRow.getCell(3), month.orders);
      moneyCell(sheetRow.getCell(4), month.discount);
      moneyCell(sheetRow.getCell(5), month.refund);
      moneyCell(sheetRow.getCell(6), month.net);
    }
    finishSheet(sheetBulanan, 6);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
