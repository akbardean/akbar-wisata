import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  BadgePercent,
  ClipboardList,
  Coins,
  MessageSquare,
  Star,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { AdminRingkasanSkeleton } from "@/components/admin/AdminSkeleton";
import { BookingStatusBadge } from "@/components/admin/StatusBadge";
import { RevenuePanel } from "@/components/admin/RevenuePanel";
import { StatCard } from "@/components/admin/StatCard";
import {
  changePercent,
  EMPTY_REVENUE_SUMMARY,
  parseRevenueSummary,
} from "@/lib/revenue";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatRupiah, formatTanggal, roleIsAdmin, tipeLabel } from "@/lib/utils";
import type { Booking } from "@/types";

export default function AdminRingkasanPage() {
  // Shell statis: judul & kerangka tersedia segera; data dinamis di-stream.
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Ringkasan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Berikut ringkasan performa Akbar Wisata.
        </p>
      </div>
      <Suspense fallback={<AdminRingkasanSkeleton />}>
        <AdminRingkasanContent />
      </Suspense>
    </div>
  );
}

function priceOf(booking: Booking) {
  return booking.final_price > 0 ? booking.final_price : booking.total_price;
}

async function AdminRingkasanContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  const user = await getCurrentUser();
  if (!user || !roleIsAdmin(user.profile?.role)) return null;

  const supabase = await createClient();
  if (!supabase)
    return (
      <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>
    );

  const [
    revenue6Res,
    revenue12Res,
    ordersRes,
    pendingRes,
    usersRes,
    reviewsRes,
    discountsRes,
    newCsRes,
    recentRes,
  ] = await Promise.all([
    supabase.rpc("admin_revenue_summary", { p_months: 6 }),
    supabase.rpc("admin_revenue_summary", { p_months: 12 }),
    supabase.from("bookings").select("id", { count: "exact", head: true }),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("reviews").select("id", { count: "exact", head: true }),
    supabase
      .from("discounts")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("cs_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "baru"),
    supabase
      .from("bookings")
      .select(
        "id, type, item_name, status, created_at, final_price, total_price",
      )
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  // Agregasi pendapatan dihitung di database (RPC), bukan dari seluruh baris.
  const revenue6 =
    revenue6Res.error || !revenue6Res.data
      ? EMPTY_REVENUE_SUMMARY
      : parseRevenueSummary(revenue6Res.data);
  const revenue12 =
    revenue12Res.error || !revenue12Res.data
      ? EMPTY_REVENUE_SUMMARY
      : parseRevenueSummary(revenue12Res.data);

  const change6 = changePercent(revenue6.total, revenue6.previousTotal);
  const change12 = changePercent(revenue12.total, revenue12.previousTotal);
  const recent = (recentRes.data ?? []) as Booking[];

  return (
    <div className="space-y-6">
      <p className="text-sm font-medium text-primary">
        Halo, {user.profile?.full_name ?? "Admin"} 👋
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Pendapatan"
          value={formatRupiah(revenue6.allTimeTotal)}
          hint={`${revenue6.allTimeOrders} pesanan terbayar`}
          icon={Coins}
          tone="success"
          link={{ href: "/admin/pendapatan" }}
        />
        <StatCard
          label="Pendapatan 6 Bulan Terakhir"
          value={formatRupiah(revenue6.total)}
          hint={`${revenue6.orders} pesanan terbayar`}
          comparison={{ percent: change6, label: "vs 6 bulan sebelumnya" }}
          icon={change6 !== null && change6 < 0 ? TrendingDown : TrendingUp}
          tone="success"
          link={{ href: "/admin/pendapatan" }}
        />
        <StatCard
          label="Pendapatan 12 Bulan Terakhir"
          value={formatRupiah(revenue12.total)}
          hint={`${revenue12.orders} pesanan terbayar`}
          comparison={{ percent: change12, label: "vs 12 bulan sebelumnya" }}
          icon={change12 !== null && change12 < 0 ? TrendingDown : TrendingUp}
          tone="success"
          link={{ href: "/admin/pendapatan" }}
        />
        <StatCard
          label="Menunggu Pembayaran"
          value={String(pendingRes.count ?? 0)}
          hint="Perlu ditindaklanjuti"
          icon={Wallet}
          tone="warning"
        />
        <StatCard
          label="Total Pesanan"
          value={String(ordersRes.count ?? 0)}
          hint="Sepanjang waktu"
          icon={ClipboardList}
          tone="info"
        />
        <StatCard
          label="Total Pengguna"
          value={String(usersRes.count ?? 0)}
          hint={`${reviewsRes.count ?? 0} ulasan · ${discountsRes.count ?? 0} diskon aktif`}
          icon={Users}
          tone="primary"
        />
        <StatCard
          label="Pesan CS Baru"
          value={String(newCsRes.count ?? 0)}
          hint={
            (newCsRes.count ?? 0) > 0
              ? "Menunggu respons"
              : "Tidak ada pesan baru"
          }
          icon={MessageSquare}
          tone={(newCsRes.count ?? 0) > 0 ? "warning" : "info"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenuePanel sixMonths={revenue6} twelveMonths={revenue12} />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 font-semibold text-slate-800">Akses Cepat</h2>
          <div className="space-y-2">
            {[
              {
                href: "/admin/pesanan",
                label: "Kelola Pesanan",
                icon: ClipboardList,
              },
              {
                href: "/admin/pesan-cs",
                label: "Balas Pesan CS",
                icon: MessageSquare,
                badge: newCsRes.count ?? 0,
              },
              { href: "/admin/diskon", label: "Atur Diskon", icon: BadgePercent },
              { href: "/admin/ulasan", label: "Moderasi Ulasan", icon: Star },
              { href: "/admin/pengguna", label: "Kelola Pengguna", icon: Users },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary/30 hover:bg-primary-50 hover:text-primary"
              >
                <item.icon className="h-4 w-4" />
                {item.label}
                {"badge" in item && (item.badge as number) > 0 && (
                  <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">
                    {(item.badge as number) > 99
                      ? "99+"
                      : (item.badge as number)}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-800">Pesanan Terbaru</h2>
          <Link
            href="/admin/pesanan"
            className="text-sm font-medium text-primary hover:underline"
          >
            Lihat semua
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-primary-900">
              Belum ada pesanan
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Pesanan pelanggan akan tampil di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recent.map((booking) => (
              <div
                key={booking.id}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="min-w-0">
                  <p
                    className="truncate text-sm font-semibold text-slate-800"
                    title={booking.item_name ?? undefined}
                  >
                    {booking.item_name ?? "-"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {tipeLabel(booking.type)} ·{" "}
                    {formatTanggal(booking.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="text-sm font-semibold text-primary">
                    {formatRupiah(priceOf(booking))}
                  </span>
                  <BookingStatusBadge status={booking.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
