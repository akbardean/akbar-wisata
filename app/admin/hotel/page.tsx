import { Suspense } from "react";
import { connection } from "next/server";
import { HotelManager } from "@/components/admin/HotelManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { Hotel, Room } from "@/types";

export default function AdminHotelPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={4} />}>
      <AdminHotelContent />
    </Suspense>
  );
}

async function AdminHotelContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/hotel");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const [hotelsRes, roomsRes] = await Promise.all([
    supabase
      .from("hotels")
      .select(
        "id, name, city, address, description, rating, image_url, facilities, is_active, created_at",
      )
      .order("name")
      .limit(1000),
    supabase
      .from("rooms")
      .select(
        "id, hotel_id, name, price_per_night, capacity, stock, image_url, is_active",
      )
      .order("price_per_night")
      .limit(1000),
  ]);

  return (
    <HotelManager
      hotels={(hotelsRes.data ?? []) as Hotel[]}
      rooms={(roomsRes.data ?? []) as Room[]}
    />
  );
}
