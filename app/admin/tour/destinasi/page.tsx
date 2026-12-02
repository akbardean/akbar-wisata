import { Suspense } from "react";
import { connection } from "next/server";
import { DestinationManager } from "@/components/admin/DestinationManager";
import { TourTabs } from "@/components/admin/TourTabs";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { Destination } from "@/types";

export default function AdminTourDestinasiPage() {
  return (
    <div className="space-y-5">
      <TourTabs active="destinations" />
      <div>
        <h1 className="text-xl font-bold text-slate-900">Destinasi</h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola destinasi populer yang tampil di beranda dan pilihan paket tour.
        </p>
      </div>
      <Suspense fallback={<AdminSkeleton rows={4} />}>
        <AdminTourDestinasiContent />
      </Suspense>
    </div>
  );
}

async function AdminTourDestinasiContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/tour/destinasi");
  const supabase = await createClient();
  if (!supabase)
    return (
      <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>
    );

  const { data } = await supabase
    .from("destinations")
    .select("id, name, slug, tagline, image_url, is_active, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  return <DestinationManager destinations={(data ?? []) as Destination[]} />;
}
