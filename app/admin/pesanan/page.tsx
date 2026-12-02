import { Suspense } from "react";
import { connection } from "next/server";
import {
  type AdminBooking,
  type OrderFilters,
  type OrderTypeCounts,
  OrderManager,
} from "@/components/admin/OrderManager";
import { AdminTableSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { TOUR_PICKUP_TIMES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus, BookingType } from "@/types";

type SearchParams = Promise<{
  type?: string | string[];
  status?: string | string[];
  pickup?: string | string[];
}>;

const BOOKING_SELECT =
  "id, user_id, type, item_id, item_name, start_date, end_date, quantity, total_price, status, discount_id, discount_amount, final_price, payment_status, payment_method, order_id, paid_at, payment_expires_at, pickup_address, pickup_city, pickup_notes, pickup_lat, pickup_lng, pickup_time, fulfillment_status, partner_name, partner_booking_code, admin_notes, confirmed_at, confirmed_by, terms_accepted, terms_accepted_at, terms_version, inventory_released, boarding_terminal_id, dropoff_terminal_id, refund_status, refund_reason, refund_notes, refund_account, refunded_at, created_at, profiles!bookings_user_id_fkey(full_name, phone)";

const VALID_TYPES = new Set(["bus", "hotel", "tour"]);
const VALID_STATUSES = new Set([
  "pending",
  "dikonfirmasi",
  "selesai",
  "dibatalkan",
]);
const VALID_PICKUPS = new Set<string>(TOUR_PICKUP_TIMES);

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default function AdminPesananPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  // Shell statis; filter & data masuk lewat Suspense di bawah.
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pesanan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Pantau dan kelola semua pesanan pelanggan.
        </p>
      </div>
      <Suspense fallback={<AdminTableSkeleton />}>
        <AdminPesananContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminPesananContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  // auth-js memanggil Date.now(); tunda ke request time sebelum akses auth.
  await connection();

  await requireAdmin("/admin/pesanan");

  const params = await searchParams;
  const rawType = first(params.type);
  const rawStatus = first(params.status);
  const rawPickup = first(params.pickup);

  const type = VALID_TYPES.has(rawType) ? rawType : "all";
  const status = VALID_STATUSES.has(rawStatus) ? rawStatus : "all";
  // Jam jemput hanya relevan untuk tour; abaikan bila jenis bukan tour.
  const pickup =
    type === "bus" || type === "hotel"
      ? "all"
      : VALID_PICKUPS.has(rawPickup)
        ? rawPickup
        : "all";

  const filters: OrderFilters = { type, status, pickup };

  const supabase = await createClient();
  if (!supabase)
    return (
      <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>
    );

  let query = supabase
    .from("bookings")
    .select(BOOKING_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(500);

  if (type !== "all") query = query.eq("type", type as BookingType);
  if (status !== "all") query = query.eq("status", status as BookingStatus);
  if (pickup !== "all") query = query.eq("pickup_time", pickup);

  // Hitungan tab per jenis mengabaikan filter jenis, tetapi mengikuti
  // filter status & jam jemput yang sedang aktif.
  let countsQuery = supabase
    .from("bookings")
    .select("type")
    .order("created_at", { ascending: false })
    .limit(5000);
  if (status !== "all")
    countsQuery = countsQuery.eq("status", status as BookingStatus);
  if (pickup !== "all") countsQuery = countsQuery.eq("pickup_time", pickup);

  const [result, totalRes, countsRes] = await Promise.all([
    query,
    supabase.from("bookings").select("id", { count: "exact", head: true }),
    countsQuery,
  ]);

  if (result.error) {
    return (
      <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
        Gagal memuat pesanan: {result.error.message}
      </div>
    );
  }

  const typeCounts: OrderTypeCounts = { all: 0, bus: 0, hotel: 0, tour: 0 };
  for (const row of countsRes.data ?? []) {
    if (row.type === "bus" || row.type === "hotel" || row.type === "tour") {
      typeCounts[row.type] += 1;
      typeCounts.all += 1;
    }
  }

  return (
    <OrderManager
      bookings={(result.data ?? []) as unknown as AdminBooking[]}
      filters={filters}
      total={totalRes.count ?? typeCounts.all}
      typeCounts={typeCounts}
    />
  );
}
