"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";
import { discountSchema, type DiscountInput } from "@/lib/validations/admin";

function blank(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

function toTimestamp(value: string | undefined, endOfDay = false): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return endOfDay ? `${trimmed}T23:59:59` : `${trimmed}T00:00:00`;
  }
  return trimmed;
}

export async function saveDiscount(
  input: DiscountInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = discountSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const data = parsed.data;
  const code = blank(data.code);

  const payload = {
    code: code ? code.toUpperCase().replace(/\s+/g, "") : null,
    name: data.name,
    type: data.type,
    value: data.value,
    applies_to: data.applies_to,
    item_id: data.applies_to === "all" ? null : blank(data.item_id),
    min_purchase: data.min_purchase,
    max_discount: data.max_discount ?? null,
    start_date: toTimestamp(data.start_date),
    end_date: toTimestamp(data.end_date, true),
    quota: data.quota ?? null,
    is_active: data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("discounts").update(payload).eq("id", id)
    : await ctx.supabase.from("discounts").insert(payload);

  if (error) {
    if (error.code === "23505") {
      return { error: "Kode promo sudah dipakai diskon lain." };
    }
    return { error: `Gagal menyimpan diskon: ${error.message}` };
  }

  await logAdminAction(ctx.supabase, id ? "update" : "create", "discounts", id);
  updateTag("discounts");
  revalidateTag("discounts", "max");
  revalidatePath("/admin/diskon");
  return { success: id ? "Diskon diperbarui." : "Diskon ditambahkan." };
}

export async function toggleDiscount(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("discounts")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "discounts", id);
  updateTag("discounts");
  revalidateTag("discounts", "max");
  revalidatePath("/admin/diskon");
  return { success: isActive ? "Diskon diaktifkan." : "Diskon dinonaktifkan." };
}

export async function deleteDiscount(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase.from("discounts").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus diskon: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "discounts", id);
  updateTag("discounts");
  revalidateTag("discounts", "max");
  revalidatePath("/admin/diskon");
  return { success: "Diskon dihapus." };
}
