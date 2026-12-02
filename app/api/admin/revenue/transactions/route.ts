import { NextResponse } from "next/server";
import { revenueAuthError } from "@/lib/api/admin-revenue";
import { allowAction } from "@/lib/security/rate-limit";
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

  const { data, error } = await supabase.rpc("admin_revenue_transactions", {
    p_from: query.from,
    p_to: query.to,
    p_type: query.type,
    p_limit: query.pageSize,
    p_offset: (query.page - 1) * query.pageSize,
    p_search: query.search,
  });

  if (error) {
    return NextResponse.json(
      { error: "Gagal memuat transaksi." },
      { status: 500 },
    );
  }

  return NextResponse.json(data ?? { total: 0, rows: [] });
}
