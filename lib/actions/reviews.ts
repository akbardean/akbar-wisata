"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth";
import { reviewSchema } from "@/lib/validations/admin";

const REVIEWABLE_STATUSES = ["dikonfirmasi", "selesai"];

export interface ReviewActionResult {
  error?: string;
  success?: string;
}

export async function submitReview(input: {
  bookingId: string;
  rating: number;
  comment: string;
}): Promise<ReviewActionResult> {
  const parsed = reviewSchema.safeParse({
    rating: input.rating,
    comment: input.comment,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  if (!supabase) return { error: "Supabase belum dikonfigurasi." };

  const user = await getAuthSession();
  if (!user) return { error: "Anda harus masuk terlebih dahulu." };

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, type, item_id, status")
    .eq("id", input.bookingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!booking) return { error: "Pesanan tidak ditemukan." };
  if (!REVIEWABLE_STATUSES.includes(booking.status)) {
    return { error: "Ulasan hanya dapat diberikan setelah pesanan dibayar." };
  }

  const { data: existing } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", input.bookingId)
    .maybeSingle();
  if (existing) return { error: "Anda sudah memberi ulasan untuk pesanan ini." };

  const { error } = await supabase.from("reviews").insert({
    user_id: user.id,
    type: booking.type,
    item_id: booking.item_id,
    booking_id: booking.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
    is_visible: true,
  });
  if (error) return { error: `Gagal menyimpan ulasan: ${error.message}` };

  updateTag("reviews");
  revalidateTag("reviews", "max");
  revalidatePath("/riwayat");
  return { success: "Terima kasih atas ulasan Anda!" };
}
