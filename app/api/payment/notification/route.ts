import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { BOOKING_FIELDS } from "@/lib/data/booking-select";
import { verifyMidtransSignature } from "@/lib/midtrans";
import { applyPaymentUpdate } from "@/lib/payment/sync";
import type { Booking } from "@/types";

interface MidtransNotification {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
}

/**
 * Webhook notifikasi Midtrans (HTTP notification).
 * Sudah dikecualikan dari proxy/middleware (matcher api/*).
 * Selalu memverifikasi signature SHA512 sebelum memproses.
 */
export async function POST(request: Request) {
  let payload: MidtransNotification;
  try {
    payload = (await request.json()) as MidtransNotification;
  } catch {
    return NextResponse.json({ error: "Body tidak valid." }, { status: 400 });
  }

  if (!verifyMidtransSignature(payload)) {
    return NextResponse.json({ error: "Signature tidak valid." }, { status: 401 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Pembayaran belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const { data: booking } = await admin
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("order_id", payload.order_id ?? "")
    .maybeSingle();

  if (!booking) {
    // Transaksi tidak dikenal — balas 200 agar Midtrans tidak retry terus.
    return NextResponse.json({ ok: true });
  }

  const result = await applyPaymentUpdate(
    admin,
    booking as Booking,
    payload as MidtransNotification & { order_id: string },
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Gagal memproses notifikasi." },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true });
}
