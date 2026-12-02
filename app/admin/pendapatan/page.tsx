import { Suspense } from "react";
import { connection } from "next/server";
import { RevenueReport } from "@/components/admin/RevenueReport";
import { AdminRingkasanSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { buildRevenuePresets } from "@/lib/revenue-periods";

export default function AdminPendapatanPage() {
  // Shell statis; seluruh data laporan masuk lewat Suspense.
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pendapatan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Laporan pendapatan terbayar, refund, diskon, dan transaksi per periode.
        </p>
      </div>
      <Suspense fallback={<AdminRingkasanSkeleton />}>
        <AdminPendapatanContent />
      </Suspense>
    </div>
  );
}

async function AdminPendapatanContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();
  await requireAdmin("/admin/pendapatan");

  // "sv-SE" menghasilkan YYYY-MM-DD; zona WIB sesuai definisi pendapatan.
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Jakarta",
  });

  return <RevenueReport presets={buildRevenuePresets(today)} />;
}
