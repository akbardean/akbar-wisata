"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";

export async function toggleReviewVisibility(
  id: string,
  isVisible: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("reviews")
    .update({ is_visible: isVisible })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status ulasan: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "reviews", id);
  updateTag("reviews");
  revalidateTag("reviews", "max");
  revalidatePath("/admin/ulasan");
  return { success: isVisible ? "Ulasan ditampilkan." : "Ulasan disembunyikan." };
}

export async function deleteReview(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase.from("reviews").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus ulasan: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "reviews", id);
  updateTag("reviews");
  revalidateTag("reviews", "max");
  revalidatePath("/admin/ulasan");
  return { success: "Ulasan dihapus." };
}
