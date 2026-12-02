import { NextResponse } from "next/server";
import { z } from "zod";
import { allowAction } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { BOOKING_FIELDS } from "@/lib/data/booking-select";
import {
  createSnapTransaction,
  midtransConfigured,
  type SnapItem,
} from "@/lib/midtrans";
import { jumlahBayar, tipeLabel } from "@/lib/utils";
import type { Booking } from "@/types";

const bodySchema = z.object({ bookingId: z.string().uuid() });

const EXPIRY_HOURS = 24;

function generateOrderId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).slice(2, 8);
  return `AW-${timestamp}-${random}`;
}

function buildItemDetails(booking: Booking, discountName: string | null): SnapItem[] {
  const items: SnapItem[] = [
    {
      id: booking.item_id,
      name: `${tipeLabel(booking.type)}: ${booking.item_name ?? "Pesanan"}`.slice(
        0,
        50,
      ),
      price: booking.total_price,
      quantity: 1,
    },
  ];
  if (booking.discount_amount > 0) {
    items.push({
      id: "DISCOUNT",
      name: (discountName ? `Diskon ${discountName}` : "Diskon Promo").slice(0, 50),
      price: -booking.discount_amount,
      quantity: 1,
    });
  }
  return items;
}

export async function POST(request: Request) {
  if (!midtransConfigured()) {
    return NextResponse.json(
      { error: "Pembayaran belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  if (!(await allowAction("payment-create"))) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi nanti." },
      { status: 429 },
    );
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("phone_verified_at")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.phone_verified_at) {
    return NextResponse.json(
      {
        error: "Verifikasi nomor telepon terlebih dahulu",
        code: "phone_verification_required",
      },
      { status: 403 },
    );
  }

  const { data: booking, error } = await supabase
    .from("bookings")
    .select(BOOKING_FIELDS)
    .eq("id", parsed.data.bookingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !booking) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  if (booking.payment_status === "paid") {
    return NextResponse.json(
      { error: "Pesanan ini sudah lunas." },
      { status: 409 },
    );
  }

  if (booking.status !== "pending") {
    return NextResponse.json(
      { error: "Pesanan ini tidak dapat dibayar lagi." },
      { status: 409 },
    );
  }

  if (
    booking.payment_expires_at &&
    new Date(booking.payment_expires_at).getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { error: "Batas waktu pembayaran telah berakhir." },
      { status: 409 },
    );
  }

  const grossAmount = jumlahBayar(booking);
  if (grossAmount <= 0) {
    return NextResponse.json(
      { error: "Nominal pembayaran tidak valid." },
      { status: 400 },
    );
  }

  // Tour wajib memiliki titik penjemputan (address minimal 10)
  if (booking.type === "tour") {
    const addr = booking.pickup_address?.toString().trim() ?? "";
    const city = booking.pickup_city?.toString().trim() ?? "";
    if (addr.length < 10 || city.length < 1) {
      return NextResponse.json(
        {
          error: "Lengkapi titik penjemputan terlebih dahulu.",
          code: "pickup_required",
        },
        { status: 400 },
      );
    }
  }

  // Pakai ulang snap token yang masih berlaku
  if (
    booking.snap_token &&
    booking.payment_expires_at &&
    new Date(booking.payment_expires_at).getTime() > Date.now()
  ) {
    return NextResponse.json({
      token: booking.snap_token,
      orderId: booking.order_id,
      reused: true,
    });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Pembayaran belum dikonfigurasi." },
      { status: 503 },
    );
  }

  // Nama diskon untuk baris diskon negatif di item_details
  let discountName: string | null = null;
  if (booking.discount_amount > 0 && booking.discount_id) {
    const { data: discount } = await admin
      .from("discounts")
      .select("name")
      .eq("id", booking.discount_id)
      .maybeSingle();
    discountName = discount?.name ?? null;
  }

  const orderId = generateOrderId();
  const items = buildItemDetails(booking, discountName);

  // Nominal item_details (termasuk diskon negatif) wajib sama dengan gross_amount
  const itemSum = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  if (itemSum !== grossAmount) {
    return NextResponse.json(
      { error: "Terjadi kesalahan menyiapkan rincian pembayaran." },
      { status: 500 },
    );
  }

  const profileName =
    (user.user_metadata?.full_name as string | undefined) ?? "Pelanggan";
  const profilePhone =
    (user.user_metadata?.phone as string | undefined) ?? undefined;

  const result = await createSnapTransaction({
    orderId,
    grossAmount,
    items,
    customer: {
      firstName: profileName,
      email: user.email ?? undefined,
      phone: profilePhone,
    },
    customField1:
      booking.type === "tour" && booking.pickup_address && booking.pickup_city
        ? `Titik jemput: ${booking.pickup_city} — ${booking.pickup_address}`.slice(0, 200)
        : undefined,
  });

  if (result.error || !result.token) {
    return NextResponse.json(
      { error: result.error ?? "Gagal membuat transaksi pembayaran." },
      { status: 502 },
    );
  }

  const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000);

  const { error: updateError } = await admin
    .from("bookings")
    .update({
      order_id: orderId,
      snap_token: result.token,
      payment_expires_at: expiresAt.toISOString(),
    })
    .eq("id", booking.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Gagal menyimpan data pembayaran. Coba lagi." },
      { status: 500 },
    );
  }

  return NextResponse.json({ token: result.token, orderId });
}
