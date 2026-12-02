"use server";

import { revalidatePath } from "next/cache";
import { uuidSchema } from "@/lib/security/input";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";
import type { BookingStatus } from "@/types";

const ALLOWED_STATUSES: BookingStatus[] = [
  "pending",
  "dikonfirmasi",
  "selesai",
  "dibatalkan",
];

const STATUS_BUTUH_PEMBAYARAN: BookingStatus[] = ["dikonfirmasi", "selesai"];

function pesanBelumDibayar(status: BookingStatus): string {
  return status === "dikonfirmasi"
    ? "Pesanan belum dibayar, tidak bisa dikonfirmasi."
    : "Pesanan belum dibayar, tidak bisa diselesaikan.";
}

function revalidatePesanan() {
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin");
  revalidatePath("/riwayat");
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus,
): Promise<AdminActionResult> {
  if (!ALLOWED_STATUSES.includes(status) || !uuidSchema.safeParse(id).success) {
    return { error: "Status atau pesanan tidak valid." };
  }

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  // Ambil status pembayaran terbaru dari server: proteksi tidak boleh
  // bergantung pada UI saja.
  const { data: booking, error: fetchError } = await ctx.supabase
    .from("bookings")
    .select("payment_status")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return { error: `Gagal memuat pesanan: ${fetchError.message}` };
  }
  if (!booking) return { error: "Pesanan tidak ditemukan." };

  if (
    STATUS_BUTUH_PEMBAYARAN.includes(status) &&
    booking.payment_status !== "paid"
  ) {
    return { error: pesanBelumDibayar(status) };
  }

  const { error } = await ctx.supabase
    .from("bookings")
    .update({ status })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "update-status", "bookings", id);
  revalidatePesanan();
  return { success: "Status pesanan diperbarui." };
}

/**
 * Mengembalikan pesanan lama yang tidak konsisten ke status awal.
 * Hanya untuk pesanan berstatus dikonfirmasi/selesai yang belum lunas.
 */
export async function resetBookingToPending(
  id: string,
): Promise<AdminActionResult> {
  if (!uuidSchema.safeParse(id).success) {
    return { error: "Pesanan tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { data: booking, error: fetchError } = await ctx.supabase
    .from("bookings")
    .select("status, payment_status")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return { error: `Gagal memuat pesanan: ${fetchError.message}` };
  }
  if (!booking) return { error: "Pesanan tidak ditemukan." };

  if (!STATUS_BUTUH_PEMBAYARAN.includes(booking.status)) {
    return {
      error:
        "Hanya pesanan berstatus dikonfirmasi atau selesai yang dapat dikembalikan ke menunggu pembayaran.",
    };
  }

  if (booking.payment_status === "paid") {
    return {
      error:
        "Pesanan sudah dibayar. Batalkan pesanan atau proses refund, jangan ubah ke menunggu pembayaran.",
    };
  }

  const { error } = await ctx.supabase
    .from("bookings")
    .update({ status: "pending" })
    .eq("id", id);
  if (error) return { error: `Gagal mengembalikan status: ${error.message}` };

  await logAdminAction(ctx.supabase, "reset-status", "bookings", id);
  revalidatePesanan();
  return { success: "Status dikembalikan ke menunggu pembayaran." };
}

export async function deleteBooking(id: string): Promise<AdminActionResult> {
  if (!uuidSchema.safeParse(id).success) {
    return { error: "Pesanan tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase.from("bookings").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus pesanan: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "bookings", id);
  revalidatePesanan();
  return { success: "Pesanan dihapus." };
}
