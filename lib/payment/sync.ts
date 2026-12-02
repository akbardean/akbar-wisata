import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendBookingEmail } from "@/lib/email";
import { mapMidtransToPayment } from "@/lib/payment/midtrans-mapper";
import { logSecurityEvent } from "@/lib/security/audit";
import type {
  Booking,
  BookingStatus,
  Database,
  FulfillmentStatus,
  Json,
  PaymentStatus,
} from "@/types";

export interface MidtransPayload {
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  gross_amount?: string | number;
  status_code?: string;
  signature_key?: string;
  transaction_id?: string;
  order_id?: string;
}

export interface PaymentSyncResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
  paymentStatus?: PaymentStatus;
  bookingStatus?: BookingStatus;
}

type AdminClient = SupabaseClient<Database>;

/** Nominal yang harus dibayar sesuai DB (harga setelah diskon). */
export function expectedGrossAmount(booking: Booking): number {
  return booking.final_price > 0 ? booking.final_price : booking.total_price;
}

/**
 * Terapkan hasil notifikasi/status Midtrans ke database:
 *  - cocokkan gross_amount dengan DB (tolak bila beda)
 *  - upsert baris payments (idempotent per order_id)
 *  - perbarui payment_status, payment_method, paid_at, dan status booking
 * Bus & hotel: pembayaran sukses = menunggu konfirmasi mitra (fulfillment).
 * Tour: tetap otomatis dikonfirmasi (alur lama).
 * Dipakai bersama oleh webhook notification dan API status.
 */
export async function applyPaymentUpdate(
  admin: AdminClient,
  booking: Booking,
  payload: MidtransPayload,
): Promise<PaymentSyncResult> {
  const paymentStatus = mapMidtransToPayment(
    payload.transaction_status,
    payload.fraud_status,
  );

  if (!paymentStatus) {
    return { ok: true, skipped: true };
  }

  const orderId = payload.order_id ?? booking.order_id;
  if (!orderId) {
    return { ok: false, error: "Pesanan tidak memiliki order_id pembayaran." };
  }

  const expected = expectedGrossAmount(booking);
  const received = Number(payload.gross_amount);
  if (!Number.isFinite(received) || received !== expected) {
    await logSecurityEvent({
      eventType: "payment_amount_mismatch",
      severity: "critical",
      targetType: "bookings",
      targetId: booking.id,
      detail: { field: "gross_amount", matched: false },
    });
    return {
      ok: false,
      error: "Nominal transaksi tidak cocok dengan tagihan.",
    };
  }

  const isNewlyPaid = paymentStatus === "paid" && !booking.paid_at;

  let newBookingStatus: BookingStatus = booking.status;
  let newFulfillment: FulfillmentStatus | undefined;

  if (paymentStatus === "paid") {
    if (booking.type === "tour") {
      // Tour: alur lama — langsung dikonfirmasi.
      newBookingStatus = "dikonfirmasi";
      newFulfillment = "terkonfirmasi";
    } else {
      // Bus & hotel: tunggu konfirmasi mitra (idempoten saat webhook berulang).
      newBookingStatus = booking.status;
      if (booking.fulfillment_status === "menunggu_konfirmasi" || isNewlyPaid) {
        newFulfillment = "menunggu_konfirmasi";
      }
    }
  }

  // 1. Catat riwayat pembayaran (idempotent)
  const { error: paymentError } = await admin.from("payments").upsert(
    {
      booking_id: booking.id,
      order_id: orderId,
      gross_amount: expected,
      payment_type: payload.payment_type ?? null,
      transaction_status: payload.transaction_status ?? null,
      raw_response: JSON.parse(JSON.stringify(payload)) as Json,
    },
    { onConflict: "order_id" },
  );
  if (paymentError) {
    return { ok: false, error: `Gagal menyimpan pembayaran: ${paymentError.message}` };
  }

  // 2. Perbarui status pembayaran & pesanan
  const bookingUpdate: Database["public"]["Tables"]["bookings"]["Update"] = {
    payment_status: paymentStatus,
    payment_method: payload.payment_type ?? booking.payment_method ?? null,
    status: newBookingStatus,
    order_id: orderId,
  };
  if (newFulfillment) {
    bookingUpdate.fulfillment_status = newFulfillment;
  }
  if (paymentStatus === "paid" && !booking.paid_at) {
    bookingUpdate.paid_at = new Date().toISOString();
  }

  const { error: bookingError } = await admin
    .from("bookings")
    .update(bookingUpdate)
    .eq("id", booking.id);
  if (bookingError) {
    return { ok: false, error: `Gagal memperbarui pesanan: ${bookingError.message}` };
  }

  // 3. Email "pembayaran diterima" (sekali saja saat transisi paid pertama)
  if (isNewlyPaid) {
    try {
      const [{ data: profile }, { data: authUser }] = await Promise.all([
        admin
          .from("profiles")
          .select("full_name")
          .eq("id", booking.user_id)
          .maybeSingle(),
        admin.auth.admin.getUserById(booking.user_id),
      ]);
      const email = authUser.user?.email;
      if (email) {
        await sendBookingEmail(admin, {
          booking: {
            ...booking,
            payment_status: "paid",
            profiles_full_name: profile?.full_name ?? null,
          },
          template: "pembayaran_diterima",
          to: email,
        });
      }
    } catch (err) {
      console.warn("[payment-sync] gagal mengirim email konfirmasi.");
      void err;
    }
  }

  return {
    ok: true,
    paymentStatus,
    bookingStatus: newBookingStatus,
  };
}
