import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { BOOKING_FIELDS } from "@/lib/data/booking-select";
import { getMidtransStatus, midtransConfigured } from "@/lib/midtrans";
import { applyPaymentUpdate } from "@/lib/payment/sync";
import type { Booking } from "@/types";

const querySchema = z.object({ bookingId: z.string().uuid() });

/**
 * Sinkronkan status pembayaran dari Midtrans ke database.
 * Dibutuhkan karena webhook tidak menjangkau localhost (development).
 */
export async function GET(request: Request) {
  if (!midtransConfigured()) {
    return NextResponse.json(
      { error: "Pembayaran belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    bookingId: searchParams.get("bookingId") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 },
    );
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("id", parsed.data.bookingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  if (!booking.order_id) {
    return NextResponse.json(
      { error: "Pembayaran belum dimulai untuk pesanan ini." },
      { status: 409 },
    );
  }

  const status = await getMidtransStatus(booking.order_id);
  if (!status.ok) {
    return NextResponse.json(
      { error: status.error ?? "Gagal menghubungi Midtrans." },
      { status: 502 },
    );
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Pembayaran belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const result = await applyPaymentUpdate(
    admin,
    booking as Booking,
    status as Parameters<typeof applyPaymentUpdate>[2],
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Gagal menyinkronkan status pembayaran." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    paymentStatus: result.paymentStatus ?? booking.payment_status,
    bookingStatus: result.bookingStatus ?? booking.status,
  });
}
