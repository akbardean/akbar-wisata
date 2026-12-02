import { NextResponse } from "next/server";
import { sendBookingEmail } from "@/lib/email";
import { safeSecretEqual } from "@/lib/security/rate-limit";
import { getAdminClient } from "@/lib/supabase/admin";
import { BOOKING_FIELDS } from "@/lib/data/booking-select";

/**
 * Cron pembersih: batalkan booking unpaid yang melewati payment_expires_at,
 * kembalikan stok, dan kirim email pemberitahuan.
 *
 * Keamanan: wajib header `Authorization: Bearer $CRON_SECRET`.
 * Vercel Cron: jadwalkan di vercel.json (lihat dokumentasi di laporan).
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeSecretEqual(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Tidak berwenang." }, { status: 401 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase service role belum dikonfigurasi." },
      { status: 500 },
    );
  }

  const nowIso = new Date().toISOString();
  const { data: expired, error } = await admin
    .from("bookings")
    .select("id, user_id")
    .eq("status", "pending")
    .eq("payment_status", "unpaid")
    .lt("payment_expires_at", nowIso)
    .limit(100);

  if (error) {
    return NextResponse.json(
      { error: `Gagal memuat pesanan kedaluwarsa: ${error.message}` },
      { status: 500 },
    );
  }

  let processed = 0;
  const errors: string[] = [];

  for (const booking of expired ?? []) {
    const { error: updateError } = await admin
      .from("bookings")
      .update({
        payment_status: "expired",
        status: "dibatalkan",
        fulfillment_status: "dibatalkan",
      })
      .eq("id", booking.id)
      .eq("status", "pending")
      .eq("payment_status", "unpaid");
    if (updateError) {
      errors.push(`${booking.id}: ${updateError.message}`);
      continue;
    }
    processed += 1;

    const { error: releaseError } = await admin.rpc("release_booking_inventory", {
      p_booking_id: booking.id,
    });
    if (releaseError) {
      errors.push(`release ${booking.id}: ${releaseError.message}`);
    }

    try {
      const { data: authUser } = await admin.auth.admin.getUserById(booking.user_id);
      const email = authUser.user?.email;
      if (email) {
        const { data: full } = await admin
          .from("bookings")
          .select(BOOKING_FIELDS)
          .eq("id", booking.id)
          .maybeSingle();
        if (full) {
          await sendBookingEmail(admin, {
            booking: { ...full, profiles_full_name: null },
            template: "pesanan_dibatalkan",
            to: email,
            reason: "Batas waktu pembayaran terlewat.",
          });
        }
      }
    } catch (err) {
      errors.push(`email ${booking.id}: ${err instanceof Error ? err.message : err}`);
    }
  }

  return NextResponse.json({ ok: true, processed, errors });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
