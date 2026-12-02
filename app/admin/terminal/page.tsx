import { Suspense } from "react";
import { connection } from "next/server";
import { TerminalManager } from "@/components/admin/TerminalManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { BusTerminal } from "@/types";

export default function AdminTerminalPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={4} />}>
      <AdminTerminalContent />
    </Suspense>
  );
}

async function AdminTerminalContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/terminal");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const { data, error } = await supabase
    .from("bus_terminals")
    .select(
      "id, city, name, address, lat, lng, maps_url, notes, is_active, is_primary, created_at, updated_at",
    )
    .order("city")
    .order("name")
    .limit(1000);

  if (error) {
    return (
      <p className="text-sm text-red-600">
        Gagal memuat terminal: {error.message}
      </p>
    );
  }

  return <TerminalManager terminals={(data ?? []) as BusTerminal[]} />;
}
