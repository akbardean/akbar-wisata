import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminForbidden } from "@/components/admin/AdminForbidden";
import { AdminShell } from "@/components/admin/AdminShell";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getInitials, roleIsAdmin } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard Admin | Akbar Wisata",
};

/**
 * Shell admin sengaja statis. Sesi, badge pesan CS, dan pemeriksaan akses
 * dipindah ke komponen async di dalam <Suspense> agar tidak memblokir
 * prerender / navigasi instan (tidak memakai `instant = false`).
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <AdminAuthGuard />
      </Suspense>
      <AdminShell
        userSlot={
          <Suspense fallback={<AdminUserFallback />}>
            <AdminUser />
          </Suspense>
        }
        csBadgeSlot={
          <Suspense fallback={null}>
            <CsBadge />
          </Suspense>
        }
      >
        {children}
      </AdminShell>
    </>
  );
}

async function AdminAuthGuard() {
  // auth-js memanggil Date.now(); tunda ke request time di dalam Suspense.
  await connection();

  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/admin");

  // Bukan admin: tutup seluruh shell tanpa membocorkan struktur admin.
  if (!roleIsAdmin(user.profile?.role)) {
    return (
      <div className="fixed inset-0 z-[100] overflow-y-auto bg-white">
        <AdminForbidden />
      </div>
    );
  }

  return null;
}

function AdminUserFallback() {
  return (
    <>
      <div className="hidden text-right sm:block">
        <div className="h-4 w-24 animate-pulse rounded bg-primary-100" />
        <div className="mt-1 h-3 w-32 animate-pulse rounded bg-primary-50" />
      </div>
      <span className="h-9 w-9 animate-pulse rounded-full bg-primary-100" />
    </>
  );
}

async function AdminUser() {
  await connection();

  const user = await getCurrentUser();
  if (!user) return <AdminUserFallback />;

  const name = user.profile?.full_name ?? user.email ?? "Admin";
  return (
    <>
      <div className="hidden text-right sm:block">
        <p
          className="max-w-[180px] truncate text-sm font-semibold text-slate-800"
          title={name}
        >
          {name}
        </p>
        <p
          className="max-w-[180px] truncate text-xs text-slate-500"
          title={user.email ?? ""}
        >
          {user.email ?? ""}
        </p>
      </div>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-white">
        {user.profile?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.profile.avatar_url}
            alt={name}
            className="h-full w-full object-cover"
          />
        ) : (
          getInitials(name)
        )}
      </span>
    </>
  );
}

async function CsBadge() {
  await connection();

  const supabase = await createClient();
  if (!supabase) return null;

  const { count } = await supabase
    .from("cs_messages")
    .select("id", { count: "exact", head: true })
    .eq("status", "baru");
  if (!count) return null;

  return (
    <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}
