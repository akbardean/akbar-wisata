import { Suspense } from "react";
import { connection } from "next/server";
import { TourManager } from "@/components/admin/TourManager";
import { TourTabs } from "@/components/admin/TourTabs";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { TourPackage } from "@/types";

export default function AdminTourPage() {
  return (
    <div className="space-y-5">
      <TourTabs active="tours" />
      <Suspense fallback={<AdminSkeleton rows={4} />}>
        <AdminTourContent />
      </Suspense>
    </div>
  );
}

async function AdminTourContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/tour");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const [toursRes, destinationsRes] = await Promise.all([
    supabase
      .from("tour_packages")
      .select(
        "id, slug, title, destination, duration, price, description, itinerary, includes, excludes, images, image_url, is_active, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("destinations")
      .select("id, name")
      .eq("is_active", true)
      .order("name")
      .limit(500),
  ]);

  return (
    <TourManager
      tours={(toursRes.data ?? []) as TourPackage[]}
      destinations={(destinationsRes.data ?? []) as { id: string; name: string }[]}
    />
  );
}
