import { NextResponse } from "next/server";
import { revenueAuthError } from "@/lib/api/admin-revenue";
import { allowAction } from "@/lib/security/rate-limit";
import {
  parseRevenueReport,
  parseRevenueTransactions,
  type RevenueTransaction,
} from "@/lib/revenue-report";
import {
  buildRevenueXlsx,
  MAX_EXPORT_ROWS,
  RPC_PAGE_SIZE,
  toRevenueCsv,
} from "@/lib/server/revenue-export";
import { createClient } from "@/lib/supabase/server";
import { parseRevenueQuery } from "@/lib/validations/revenue";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = parseRevenueQuery(params);
  if (!query) {
    return NextResponse.json(
      { error: "Parameter laporan tidak valid." },
      { status: 400 },
    );
  }

  const authError = await revenueAuthError();
  if (authError) return authError;
  if (!(await allowAction("admin-search"))) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi nanti." },
      { status: 429 },
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 503 },
    );
  }

  try {
    // Ringkasan untuk Sheet 1 "Ringkasan" dan Sheet 3 "Per Bulan".
    const { data: reportData, error: reportError } = await supabase.rpc(
      "admin_revenue_report",
      {
        p_from: query.from,
        p_to: query.to,
        p_type: query.type,
      },
    );
    if (reportError) throw new Error("Gagal memuat ringkasan laporan.");
    const report = parseRevenueReport(reportData);

    // Ambil transaksi per halaman sampai habis atau mencapai batas ekspor.
    const rows: RevenueTransaction[] = [];
    let total = 0;
    while (rows.length < MAX_EXPORT_ROWS) {
      const limit = Math.min(RPC_PAGE_SIZE, MAX_EXPORT_ROWS - rows.length);
      const { data, error } = await supabase.rpc("admin_revenue_transactions", {
        p_from: query.from,
        p_to: query.to,
        p_type: query.type,
        p_limit: limit,
        p_offset: rows.length,
        p_search: query.search,
      });
      if (error) throw new Error("Gagal memuat transaksi laporan.");

      const parsed = parseRevenueTransactions(data);
      total = parsed.total;
      if (parsed.rows.length === 0) break;
      rows.push(...parsed.rows);
      if (rows.length >= total) break;
    }

    const filename = `pendapatan-${query.from}_${query.to}${
      query.type === "all" ? "" : `_${query.type}`
    }`;

    if (query.format === "csv") {
      return new NextResponse(toRevenueCsv(rows), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const buffer = await buildRevenueXlsx(report, rows, {
      from: query.from,
      to: query.to,
      type: query.type,
      truncated: total > rows.length,
      totalRows: total,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal menyusun laporan pendapatan.",
      },
      { status: 500 },
    );
  }
}
