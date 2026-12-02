import { Suspense } from "react";
import { connection } from "next/server";
import type { AdminReview } from "@/components/admin/ReviewManager";
import { ReviewManager } from "@/components/admin/ReviewManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";

export default function AdminUlasanPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={4} />}>
      <AdminUlasanContent />
    </Suspense>
  );
}

async function AdminUlasanContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/ulasan");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const { data } = await supabase
    .from("reviews")
    .select(
      "id, type, item_id, rating, comment, is_visible, created_at, profiles!reviews_user_id_fkey(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  return <ReviewManager reviews={(data ?? []) as unknown as AdminReview[]} />;
}
