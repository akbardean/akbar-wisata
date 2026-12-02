import { Suspense } from "react";
import { connection } from "next/server";
import type { AdminUser } from "@/components/admin/UserManager";
import { UserManager } from "@/components/admin/UserManager";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export default function AdminPenggunaPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={5} />}>
      <AdminPenggunaContent />
    </Suspense>
  );
}

async function AdminPenggunaContent() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  const user = await requireAdmin("/admin/pengguna");
  const supabase = await createClient();
  if (!supabase)
    return <p className="text-sm text-slate-500">Supabase belum dikonfigurasi.</p>;

  const admin = getAdminClient();
  const [profilesRes, authUsersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, phone_verified_at, avatar_url, role, created_at")
      .order("created_at", { ascending: false })
      .limit(1000),
    admin
      ? admin.auth.admin.listUsers({ perPage: 1000 })
      : Promise.resolve(null),
  ]);

  const emailById = new Map<string, string>();
  for (const u of authUsersRes?.data?.users ?? []) {
    if (u.email) emailById.set(u.id, u.email);
  }

  const users: AdminUser[] = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    full_name: p.full_name,
    phone: p.phone,
    phone_verified_at: p.phone_verified_at,
    avatar_url: p.avatar_url,
    role: p.role,
    created_at: p.created_at,
    email: emailById.get(p.id) ?? null,
  }));

  return <UserManager users={users} currentUserId={user.id} />;
}
