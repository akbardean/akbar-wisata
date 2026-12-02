import { Suspense } from "react";
import { connection } from "next/server";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { getAdminClient } from "@/lib/supabase/admin";
import { formatTanggal } from "@/lib/utils";

export default function AdminKeamananPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Keamanan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Jejak peristiwa keamanan: percobaan masuk, perubahan role, aksi admin,
          refund, dan pembatasan laju. Tanpa OTP, token, atau nomor lengkap.
        </p>
      </div>
      <Suspense fallback={<AdminSkeleton rows={5} />}>
        <AdminKeamananContent />
      </Suspense>
    </div>
  );
}

async function AdminKeamananContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();
  await requireAdmin("/admin/keamanan");

  const admin = getAdminClient();
  if (!admin) {
    return (
      <p className="text-sm text-slate-500">
        Supabase service role belum dikonfigurasi.
      </p>
    );
  }

  const { data, error } = await admin
    .from("security_events")
    .select("id, event_type, severity, actor_id, target_type, target_id, detail, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
        Gagal memuat jejak keamanan. Jalankan migrasi 0023 terlebih dahulu.
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {!data || data.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-slate-400">
          Belum ada peristiwa keamanan yang tercatat.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wide text-slate-500">
                {["Waktu", "Jenis", "Tingkat", "Aktor", "Target", "Detail"].map(
                  (header) => (
                    <th key={header} className="px-4 py-3 font-semibold">
                      {header}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {data.map((event) => (
                <tr key={event.id} className="text-slate-600">
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {formatTanggal(event.created_at, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Jakarta",
                    })}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                    {event.event_type}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={
                        event.severity === "critical"
                          ? "font-semibold text-red-600"
                          : event.severity === "warning"
                            ? "font-semibold text-amber-600"
                            : "text-slate-500"
                      }
                    >
                      {event.severity}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    {event.actor_id ? event.actor_id.slice(0, 8) : "-"}
                  </td>
                  <td className="px-4 py-2.5">
                    {event.target_type
                      ? `${event.target_type}${event.target_id ? `:${event.target_id.slice(0, 8)}` : ""}`
                      : "-"}
                  </td>
                  <td className="max-w-[320px] truncate px-4 py-2.5" title="Detail peristiwa">
                    {JSON.stringify(event.detail ?? {}).slice(0, 160)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
