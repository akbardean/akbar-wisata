import { Suspense } from "react";
import { connection } from "next/server";
import { DiscountManager } from "@/components/admin/DiscountManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { Discount } from "@/types";

export default function AdminDiskonPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={4} />}>
      <AdminDiskonContent />
    </Suspense>
  );
}

async function AdminDiskonContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/diskon");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const { data } = await supabase
    .from("discounts")
    .select(
      "id, code, name, type, value, applies_to, item_id, min_purchase, max_discount, start_date, end_date, quota, used_count, is_active, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  return <DiscountManager discounts={(data ?? []) as Discount[]} />;
}
