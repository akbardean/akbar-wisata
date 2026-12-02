import { Suspense } from "react";
import { connection } from "next/server";
import { BusManager } from "@/components/admin/BusManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { Bus, BusCompany, BusTerminal } from "@/types";

export default function AdminBusPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={4} />}>
      <AdminBusContent />
    </Suspense>
  );
}

async function AdminBusContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/bus");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const [companiesRes, busesRes, terminalsRes] = await Promise.all([
    supabase
      .from("bus_companies")
      .select(
        "id, name, logo_url, slug, description, rating, photos, is_active, created_at",
      )
      .order("name")
      .limit(1000),
    supabase
      .from("buses")
      .select(
        "id, name, class, origin, destination, departure_time, arrival_time, price, total_seats, image_url, company_id, facilities, is_active, boarding_terminal_id, dropoff_terminal_id, boarding_note, dropoff_note, created_at",
      )
      .order("departure_time")
      .limit(1000),
    supabase
      .from("bus_terminals")
      .select(
        "id, city, name, address, lat, lng, maps_url, notes, is_active, is_primary, created_at, updated_at",
      )
      .order("city")
      .order("name")
      .limit(1000),
  ]);

  return (
    <BusManager
      companies={(companiesRes.data ?? []) as BusCompany[]}
      buses={(busesRes.data ?? []) as Bus[]}
      terminals={(terminalsRes.data ?? []) as BusTerminal[]}
    />
  );
}
