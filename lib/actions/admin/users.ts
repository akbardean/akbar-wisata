"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";
import { roleSchema } from "@/lib/validations/admin";

type Role = z.infer<typeof roleSchema>;

const userIdSchema = z.string().uuid();

/**
 * Ubah role pengguna. Validasi peran dan hak akses dilakukan ulang di server:
 * - roleSchema hanya menerima 'user' | 'admin'
 * - requireAdminActionContext + RPC is_admin() memastikan pemanggil admin
 * - admin terakhir tidak boleh menurunkan dirinya sendiri
 */
export async function changeUserRole(
  userId: string,
  role: string,
): Promise<AdminActionResult> {
  const parsedRole = roleSchema.safeParse(role);
  if (!parsedRole.success) {
    return { error: "Role tidak valid." };
  }
  if (!userIdSchema.safeParse(userId).success) {
    return { error: "Pengguna tidak valid." };
  }
  const nextRole: Role = parsedRole.data;

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  // Cek ulang di database, bukan hanya dari profil yang di-memoize.
  const { data: isAdmin, error: adminCheckError } = await ctx.supabase.rpc(
    "is_admin",
  );
  if (adminCheckError) return { error: adminCheckError.message };
  if (isAdmin !== true) return { error: "Anda tidak memiliki akses admin." };

  if (userId === ctx.userId && nextRole === "user") {
    const { count, error: countError } = await ctx.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .neq("id", ctx.userId);
    if (countError) return { error: countError.message };
    if ((count ?? 0) === 0) {
      return {
        error:
          "Tidak dapat menurunkan role Anda sendiri karena Anda satu-satunya admin.",
      };
    }
  }

  const { error } = await ctx.supabase.rpc("admin_set_role", {
    p_user_id: userId,
    p_role: nextRole,
  });
  if (error) return { error: error.message };

  await logAdminAction(ctx.supabase, `set-role:${nextRole}`, "profiles", userId);
  revalidatePath("/admin/pengguna");
  return { success: "Role pengguna diperbarui." };
}
