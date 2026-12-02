"use server";

import { revalidatePath } from "next/cache";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";

const VALID_STATUS = ["baru", "dibaca", "dibalas", "selesai"] as const;

function isCsStatus(value: string): value is (typeof VALID_STATUS)[number] {
  return (VALID_STATUS as readonly string[]).includes(value);
}

/**
 * Perbarui status dan/atau balasan admin pada satu pesan CS.
 * (dibalas && admin_reply diisi) => tandai replied_at/replied_by.
 */
export async function updateCsMessage(
  messageId: string,
  input: { status?: string; admin_reply?: string },
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const patch: {
    status?: string;
    admin_reply?: string | null;
    replied_at?: string;
    replied_by?: string;
  } = {};

  if (input.status !== undefined) {
    if (!isCsStatus(input.status)) {
      return { error: "Status tidak valid." };
    }
    patch.status = input.status;
  }

  if (input.admin_reply !== undefined) {
    const reply = input.admin_reply.trim();
    if (reply.length > 2000) {
      return { error: "Balasan maksimal 2000 karakter." };
    }
    patch.admin_reply = reply || null;
    if (reply) {
      patch.replied_at = new Date().toISOString();
      patch.replied_by = ctx.userId;
      if (!patch.status || patch.status === "baru" || patch.status === "dibaca") {
        patch.status = "dibalas";
      }
    }
  }

  if (Object.keys(patch).length === 0) {
    return { error: "Tidak ada perubahan untuk disimpan." };
  }

  const { error } = await ctx.supabase
    .from("cs_messages")
    .update(patch)
    .eq("id", messageId);

  if (error) {
    return { error: `Gagal menyimpan pesan: ${error.message}` };
  }

  await logAdminAction(ctx.supabase, "update", "cs_messages", messageId);
  revalidatePath("/admin/pesan-cs");
  revalidatePath("/admin");
  return { success: "Pesan berhasil diperbarui." };
}

/** Tandai pesan 'baru' -> 'dibaca' saat admin membuka detail pertama kali. */
export async function markCsMessageRead(
  messageId: string,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { data, error } = await ctx.supabase
    .from("cs_messages")
    .update({ status: "dibaca" })
    .eq("id", messageId)
    .eq("status", "baru")
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `Gagal menandai pesan: ${error.message}` };
  }

  if (data) {
    await logAdminAction(ctx.supabase, "read", "cs_messages", messageId);
    revalidatePath("/admin/pesan-cs");
    revalidatePath("/admin");
  }
  return { success: "Pesan ditandai sudah dibaca." };
}

export async function deleteCsMessage(
  messageId: string,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("cs_messages")
    .delete()
    .eq("id", messageId);

  if (error) {
    return { error: `Gagal menghapus pesan: ${error.message}` };
  }

  await logAdminAction(ctx.supabase, "delete", "cs_messages", messageId);
  revalidatePath("/admin/pesan-cs");
  revalidatePath("/admin");
  return { success: "Pesan berhasil dihapus." };
}
