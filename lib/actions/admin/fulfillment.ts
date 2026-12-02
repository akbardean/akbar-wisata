"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";
import { sendBookingEmail } from "@/lib/email";
import { getAdminClient } from "@/lib/supabase/admin";
import { BOOKING_FIELDS } from "@/lib/data/booking-select";
import { storeVoucher } from "@/lib/voucher";
import type { Booking, EmailTemplate } from "@/types";

const confirmSchema = z.object({
  booking_id: z.string().uuid("Pesanan tidak valid"),
  partner_name: z
    .string()
    .trim()
    .min(2, "Nama mitra (PO/hotel) wajib diisi")
    .max(120, "Nama mitra terlalu panjang"),
  partner_booking_code: z
    .string()
    .trim()
    .min(2, "Kode konfirmasi mitra wajib diisi")
    .max(120, "Kode konfirmasi terlalu panjang"),
  admin_notes: z
    .string()
    .trim()
    .max(500, "Catatan terlalu panjang")
    .optional()
    .nullable(),
  generate_voucher: z.boolean().optional().default(false),
});

export type ConfirmBookingInput = z.input<typeof confirmSchema>;

const failSchema = z.object({
  booking_id: z.string().uuid("Pesanan tidak valid"),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan wajib diisi (minimal 10 karakter)")
    .max(500, "Alasan terlalu panjang"),
});

export type FailBookingInput = z.input<typeof failSchema>;

async function loadBookingForAdmin(
  bookingId: string,
): Promise<{ booking: Booking | null; email: string | null; name: string }> {
  const admin = getAdminClient();
  if (!admin) return { booking: null, email: null, name: "" };

  const { data: booking } = await admin
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) return { booking: null, email: null, name: "" };

  const [{ data: profile }, { data: authUser }] = await Promise.all([
    admin
      .from("profiles")
      .select("full_name")
      .eq("id", booking.user_id)
      .maybeSingle(),
    admin.auth.admin.getUserById(booking.user_id),
  ]);

  return {
    booking,
    email: authUser.user?.email ?? null,
    name: profile?.full_name ?? "Pelanggan",
  };
}

async function sendEmailSafe(
  admin: NonNullable<ReturnType<typeof getAdminClient>>,
  booking: Booking,
  name: string,
  email: string | null,
  template: EmailTemplate,
  reason?: string | null,
): Promise<void> {
  if (!email) return;
  try {
    await sendBookingEmail(admin, {
      booking: { ...booking, profiles_full_name: name },
      template,
      to: email,
      reason,
    });
  } catch (err) {
    console.error(
      "[admin/fulfillment] email gagal:",
      err instanceof Error ? err.message : err,
    );
  }
}

/**
 * Konfirmasi pesanan (idempoten): set terkonfirmasi + partner, opsional
 * generate voucher, lalu kirim email. Konfirmasi ganda tidak berefek.
 */
export async function confirmBooking(
  input: ConfirmBookingInput,
): Promise<AdminActionResult> {
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { booking, email, name } = await loadBookingForAdmin(data.booking_id);
  if (!booking) return { error: "Pesanan tidak ditemukan." };

  if (booking.payment_status !== "paid") {
    return { error: "Pesanan belum dibayar, tidak bisa dikonfirmasi." };
  }

  // UPDATE bersyarat -> idempoten (tolak proses ganda)
  const { data: updatedRows, error } = await ctx.supabase
    .from("bookings")
    .update({
      status: "dikonfirmasi",
      fulfillment_status: "terkonfirmasi",
      partner_name: data.partner_name,
      partner_booking_code: data.partner_booking_code,
      admin_notes: data.admin_notes?.trim() || null,
      confirmed_at: new Date().toISOString(),
      confirmed_by: ctx.userId,
    })
    .eq("id", data.booking_id)
    .eq("payment_status", "paid")
    .eq("fulfillment_status", "menunggu_konfirmasi")
    .select("id");

  if (error) return { error: `Gagal mengonfirmasi: ${error.message}` };
  if (!updatedRows || updatedRows.length === 0) {
    return { error: "Pesanan ini sudah diproses sebelumnya." };
  }

  await logAdminAction(
    ctx.supabase,
    "fulfillment-confirm",
    "bookings",
    data.booking_id,
  );

  const admin = getAdminClient();
  if (admin) {
    if (data.generate_voucher) {
      const { generateAndStoreVoucher } = await import("@/lib/voucher");
      const result = await generateAndStoreVoucher(
        admin,
        { ...booking, partner_name: data.partner_name, partner_booking_code: data.partner_booking_code },
        name,
        ctx.userId,
      );
      if (!result.ok) {
        console.error("[admin/fulfillment] generate voucher:", result.error);
      }
    }
    await sendEmailSafe(
      admin,
      {
        ...booking,
        status: "dikonfirmasi",
        fulfillment_status: "terkonfirmasi",
        partner_name: data.partner_name,
        partner_booking_code: data.partner_booking_code,
      },
      name,
      email,
      "pesanan_terkonfirmasi",
    );
  }

  revalidatePath("/admin/pesanan");
  revalidatePath("/admin");
  revalidatePath("/riwayat");
  return { success: "Pesanan dikonfirmasi dan email dikirim." };
}

/**
 * Tandai gagal: lepas stok (idempoten), set refund diproses, kirim email.
 */
export async function markBookingFailed(
  input: FailBookingInput,
): Promise<AdminActionResult> {
  const parsed = failSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { booking, email, name } = await loadBookingForAdmin(data.booking_id);
  if (!booking) return { error: "Pesanan tidak ditemukan." };

  const { data: updatedRows, error } = await ctx.supabase
    .from("bookings")
    .update({
      status: "dibatalkan",
      fulfillment_status: "gagal",
      admin_notes: data.reason,
      refund_reason: data.reason,
      refund_status: booking.payment_status === "paid" ? "diproses" : null,
    })
    .eq("id", data.booking_id)
    .eq("fulfillment_status", "menunggu_konfirmasi")
    .select("id");

  if (error) return { error: `Gagal menandai gagal: ${error.message}` };
  if (!updatedRows || updatedRows.length === 0) {
    return { error: "Pesanan ini sudah diproses sebelumnya." };
  }

  await logAdminAction(
    ctx.supabase,
    "fulfillment-failed",
    "bookings",
    data.booking_id,
  );

  const admin = getAdminClient();
  if (admin) {
    // Lepas stok (idempoten)
    const { error: releaseError } = await admin.rpc("release_booking_inventory", {
      p_booking_id: data.booking_id,
    });
    if (releaseError) {
      console.error("[admin/fulfillment] release stok:", releaseError.message);
    }
    await sendEmailSafe(
      admin,
      {
        ...booking,
        status: "dibatalkan",
        fulfillment_status: "gagal",
        refund_status: booking.payment_status === "paid" ? "diproses" : null,
      },
      name,
      email,
      "pesanan_gagal",
      data.reason,
    );
  }

  revalidatePath("/admin/pesanan");
  revalidatePath("/admin");
  revalidatePath("/riwayat");
  return { success: "Pesanan ditandai gagal, stok dikembalikan." };
}

const uploadSchema = z.object({
  booking_id: z.string().uuid("Pesanan tidak valid"),
  file_path: z.string().trim().min(1, "File belum diunggah"),
  file_name: z.string().trim().min(1, "Nama file tidak valid"),
});

export interface RegisterUploadedVoucherInput {
  booking_id: string;
  file_path: string;
  file_name: string;
}

/** Simpan metadata voucher hasil unggahan manual admin dari bucket privat. */
export async function registerUploadedVoucher(
  input: RegisterUploadedVoucherInput,
): Promise<AdminActionResult> {
  const parsed = uploadSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  if (!data.file_path.startsWith(`vouchers/${data.booking_id}/`)) {
    return { error: "Lokasi file voucher tidak valid." };
  }

  const admin = getAdminClient();
  if (!admin) return { error: "Layanan voucher belum dikonfigurasi." };

  const { booking, name } = await loadBookingForAdmin(data.booking_id);
  if (!booking) return { error: "Pesanan tidak ditemukan." };

  const bytesRes = await admin.storage.from("vouchers").download(data.file_path);
  if (bytesRes.error) {
    return { error: `File voucher tidak ditemukan: ${bytesRes.error.message}` };
  }

  const buffer = new Uint8Array(await bytesRes.data.arrayBuffer());
  const result = await storeVoucher(
    admin,
    booking,
    buffer,
    data.file_name,
    bytesRes.data.type || "application/octet-stream",
    ctx.userId,
    booking.partner_booking_code ?? null,
  );
  if (!result.ok) return { error: result.error };

  // Hapus file sementara hasil unggahan browser (jika berbeda dari tujuan)
  if (result.voucher.file_path !== data.file_path) {
    await admin.storage.from("vouchers").remove([data.file_path]).catch(() => undefined);
  }

  await logAdminAction(
    ctx.supabase,
    "voucher-upload",
    "bookings",
    data.booking_id,
  );
  void name;

  revalidatePath("/admin/pesanan");
  revalidatePath("/riwayat");
  return { success: "Voucher berhasil disimpan." };
}

/** Generate voucher PDF otomatis untuk booking yang sudah terkonfirmasi. */
export async function generateVoucherForBooking(
  bookingId: string,
): Promise<AdminActionResult> {
  if (!z.string().uuid().safeParse(bookingId).success) {
    return { error: "Pesanan tidak valid." };
  }

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const admin = getAdminClient();
  if (!admin) return { error: "Layanan voucher belum dikonfigurasi." };

  const { booking, name } = await loadBookingForAdmin(bookingId);
  if (!booking) return { error: "Pesanan tidak ditemukan." };
  if (
    booking.fulfillment_status !== "terkonfirmasi" &&
    booking.status !== "dikonfirmasi" &&
    booking.status !== "selesai"
  ) {
    return { error: "Voucher hanya untuk pesanan terkonfirmasi." };
  }

  const { generateAndStoreVoucher } = await import("@/lib/voucher");
  const result = await generateAndStoreVoucher(admin, booking, name, ctx.userId);
  if (!result.ok) return { error: result.error };

  await logAdminAction(ctx.supabase, "voucher-generate", "bookings", bookingId);
  revalidatePath("/admin/pesanan");
  revalidatePath("/riwayat");
  return { success: "Voucher dibuat." };
}

/** Kirim ulang email berdasarkan template (tanpa mengubah data). */
export async function resendBookingEmail(
  bookingId: string,
  template: EmailTemplate,
): Promise<AdminActionResult> {
  if (!z.string().uuid().safeParse(bookingId).success) {
    return { error: "Pesanan tidak valid." };
  }

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const admin = getAdminClient();
  if (!admin) return { error: "Layanan email belum dikonfigurasi." };

  const { booking, email, name } = await loadBookingForAdmin(bookingId);
  if (!booking) return { error: "Pesanan tidak ditemukan." };
  if (!email) return { error: "Pelanggan tidak memiliki alamat email." };

  await sendEmailSafe(admin, booking, name, email, template, booking.refund_reason);
  await logAdminAction(ctx.supabase, "email-resend", "bookings", bookingId);
  revalidatePath("/admin/pesanan");
  return { success: "Email dikirim ulang." };
}
