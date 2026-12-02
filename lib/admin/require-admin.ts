import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { roleIsAdmin } from "@/lib/utils";
import type { AuthUser } from "@/types";

export { roleIsAdmin };

/**
 * Memastikan user yang sedang login adalah admin.
 * - Belum login  -> redirect ke /login?redirectTo=/admin
 * - Bukan admin  -> redirect ke /admin (layout menampilkan 403)
 *
 * Dipanggil ulang di setiap halaman & server action admin (proteksi berlapis).
 */
export async function requireAdmin(redirectTo = "/admin"): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?redirectTo=${redirectTo}`);
  if (!roleIsAdmin(user.profile?.role)) redirect("/admin");
  return user;
}
