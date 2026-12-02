import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CsManager } from "@/components/admin/CsManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { CsMessage } from "@/types";

export const metadata: Metadata = {
  title: "Pesan CS | Dashboard Admin",
};

export default function AdminPesanCsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pesan CS</h1>
        <p className="mt-1 text-sm text-slate-500">
          Pesan yang masuk dari halaman Pusat Bantuan. Klik baris untuk melihat
          detail dan membalas.
        </p>
      </div>
      <Suspense fallback={<AdminSkeleton rows={4} />}>
        <AdminPesanCsContent />
      </Suspense>
    </div>
  );
}

async function AdminPesanCsContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  await requireAdmin("/admin/pesan-cs");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const { data, error } = await supabase
    .from("cs_messages")
    .select(
      "id, user_id, name, email, message, subject, phone, status, admin_reply, replied_at, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    return (
      <p className="text-sm text-red-600">
        Gagal memuat pesan CS: {error.message}
      </p>
    );
  }

  return <CsManager messages={(data ?? []) as CsMessage[]} />;
}
