import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, roleIsAdmin } from "@/lib/utils";
import type { Database } from "@/types";

export interface AdminActionContext {
  supabase: SupabaseClient<Database>;
  userId: string;
}

export interface AdminActionError {
  error: string;
}

/**
 * Cek ulang hak admin di server untuk setiap server action admin.
 * Harga/proteksi tidak pernah hanya bergantung pada client.
 */
export async function requireAdminActionContext(): Promise<
  AdminActionContext | AdminActionError
> {
  if (!isSupabaseConfigured())
    return { error: "Supabase belum dikonfigurasi." };

  // `getCurrentUser` sudah mengambil profil (termasuk role) dan di-memoize
  // per request, jadi tidak ada query `profiles` tambahan di sini.
  const user = await getCurrentUser();
  if (!user) return { error: "Anda harus masuk terlebih dahulu." };
  if (!roleIsAdmin(user.profile?.role)) {
    return { error: "Anda tidak memiliki akses admin." };
  }

  const supabase = await createClient();
  if (!supabase) return { error: "Supabase belum dikonfigurasi." };

  return { supabase, userId: user.id };
}

export function isAdminContext(
  value: AdminActionContext | AdminActionError,
): value is AdminActionContext {
  return "supabase" in value;
}
