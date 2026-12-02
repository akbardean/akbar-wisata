"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth";
import {
  bookingPayloadSchema,
  pickupPointSchema,
  promoPreviewSchema,
} from "@/lib/validations/booking";
import { TOUR_PICKUP_TIMES } from "@/lib/constants";
import type { ActionState } from "@/lib/actions/auth";
import type { Json } from "@/types";

export interface PromoPreviewResult {
  valid: boolean;
  message?: string;
  name?: string;
  code?: string | null;
  discount_amount?: number;
  final_price?: number;
}

export async function createBooking(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = formData.get("payload");
  if (typeof raw !== "string") {
    return { error: "Data pemesanan tidak valid." };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return { error: "Data pemesanan tidak dapat dibaca." };
  }

  const parsed = bookingPayloadSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi. Isi file .env.local." };
  }

  const session = await getAuthSession();
  if (!session) {
    return { error: "Anda harus masuk untuk melakukan pemesanan." };
  }

  // Pengaman sisi server; RPC create_booking_secure juga memeriksa hal yang sama.
  const { data: profile } = await supabase
    .from("profiles")
    .select("phone_verified_at")
    .eq("id", session.id)
    .maybeSingle();
  if (!profile?.phone_verified_at) {
    return { error: "Verifikasi nomor telepon terlebih dahulu" };
  }

  const payload = parsed.data;
  const promo = payload.promo_code?.trim();

  // Pertahanan kedua di server: zod sudah membatasi nilainya, konstanta ini
  // memastikan tidak ada jam lain yang sampai ke RPC (pesan error Indonesia).
  if (payload.type === "tour") {
    const jam = payload.details?.pickup_time;
    if (
      typeof jam !== "string" ||
      !(TOUR_PICKUP_TIMES as readonly string[]).includes(jam)
    ) {
      return { error: "Pilih jam penjemputan" };
    }
  }

  const { data: bookingId, error } = await supabase.rpc("create_booking_secure", {
    p_type: payload.type,
    p_item_id: payload.item_id,
    p_start_date: payload.start_date ?? null,
    p_end_date: payload.end_date ?? null,
    p_quantity: payload.quantity,
    p_details: payload.details as Json,
    p_promo_code: promo ? promo : null,
  });

  if (error) {
    return { error: error.message };
  }

  if (!bookingId) {
    revalidatePath("/riwayat");
    redirect("/riwayat?sukses=1");
  }

  revalidatePath("/riwayat");
  redirect(`/pembayaran/${bookingId}`);
}

export async function previewDiscount(
  input: unknown,
): Promise<PromoPreviewResult> {
  const parsed = promoPreviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      message: parsed.error.issues[0]?.message ?? "Data promo tidak valid.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { valid: false, message: "Supabase belum dikonfigurasi." };
  }

  const { data, error } = await supabase.rpc("preview_discount", {
    p_code: parsed.data.code,
    p_type: parsed.data.type,
    p_amount: parsed.data.amount,
  });

  if (error) {
    return { valid: false, message: error.message };
  }

  return (data ?? { valid: false }) as unknown as PromoPreviewResult;
}

export async function cancelBooking(formData: FormData): Promise<void> {
  const bookingId = formData.get("bookingId");
  if (typeof bookingId !== "string" || !bookingId) return;

  const supabase = await createClient();
  if (!supabase) return;

  const session = await getAuthSession();
  if (!session) return;

  await supabase.rpc("cancel_own_booking", { p_booking_id: bookingId });

  revalidatePath("/riwayat");
}

export interface CancellationResult {
  ok: boolean;
  message: string;
}

/**
 * Ajukan pembatalan pesanan yang sudah dibayar tapi belum dikonfirmasi mitra.
 * Validasi & pelepasan stok dilakukan di server (RPC cancel_booking_request).
 */
export async function requestBookingCancellation(
  bookingId: string,
  reason: string,
): Promise<CancellationResult> {
  if (!bookingIdSchema.safeParse(bookingId).success) {
    return { ok: false, message: "Pesanan tidak valid." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, message: "Supabase belum dikonfigurasi." };
  }

  const session = await getAuthSession();
  if (!session) {
    return { ok: false, message: "Anda harus masuk terlebih dahulu." };
  }

  const alasan = reason.trim().slice(0, 500);
  const { error } = await supabase.rpc("cancel_booking_request", {
    p_booking_id: bookingId,
    p_reason: alasan ? alasan : null,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/riwayat");
  revalidatePath("/admin/pesanan");
  return {
    ok: true,
    message: "Pengajuan pembatalan diterima. Refund akan diproses admin.",
  };
}

function angkaOrNull(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const bookingIdSchema = z.string().uuid();

/** Ubah titik penjemputan tour selama masih unpaid (lewat RPC SECURITY DEFINER). */
export async function updateBookingPickup(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingIdRaw = formData.get("bookingId");
  if (typeof bookingIdRaw !== "string" || !bookingIdSchema.safeParse(bookingIdRaw).success) {
    return { error: "Pesanan tidak valid." };
  }

  const raw = formData.get("payload");
  if (typeof raw !== "string") {
    return { error: "Data titik penjemputan tidak valid." };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return { error: "Data titik penjemputan tidak dapat dibaca." };
  }

  const parsed = pickupPointSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi. Isi file .env.local." };
  }

  const session = await getAuthSession();
  if (!session) {
    return { error: "Anda harus masuk untuk mengubah pesanan." };
  }

  const values = parsed.data;
  if (!(TOUR_PICKUP_TIMES as readonly string[]).includes(values.pickup_time)) {
    return { error: "Pilih jam penjemputan" };
  }

  const { error } = await supabase.rpc("update_booking_pickup", {
    p_booking_id: bookingIdRaw,
    p_address: values.pickup_address,
    p_city: values.pickup_city,
    p_notes: values.pickup_notes ?? null,
    p_lat: angkaOrNull(values.pickup_lat),
    p_lng: angkaOrNull(values.pickup_lng),
    p_time: values.pickup_time,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/pembayaran/${bookingIdRaw}`);
  revalidatePath("/riwayat");
  return { success: "Titik penjemputan berhasil diperbarui." };
}
