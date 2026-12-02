import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { createVoucherSignedUrl } from "@/lib/voucher";

type Params = Promise<{ bookingId: string }>;

/**
 * Unduh voucher: pendekkan lewat signed URL (5 menit).
 * Server memastikan booking milik user & sudah terkonfirmasi mitra.
 * Tidak pernah membuat URL publik permanen.
 */
export async function GET(_request: Request, { params }: { params: Params }) {
  const { bookingId } = await params;

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Anda harus masuk." }, { status: 401 });
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, fulfillment_status, payment_status, status")
    .eq("id", bookingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  const terkonfirmasi =
    booking.fulfillment_status === "terkonfirmasi" ||
    booking.status === "dikonfirmasi" ||
    booking.status === "selesai";
  if (!terkonfirmasi) {
    return NextResponse.json(
      { error: "Voucher tersedia setelah pesanan dikonfirmasi mitra." },
      { status: 409 },
    );
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Layanan voucher belum dikonfigurasi." },
      { status: 500 },
    );
  }

  const { data: voucher } = await admin
    .from("booking_vouchers")
    .select("file_path")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!voucher?.file_path) {
    return NextResponse.json(
      { error: "Voucher belum diunggah. Hubungi CS." },
      { status: 404 },
    );
  }

  const signedUrl = await createVoucherSignedUrl(admin, voucher.file_path, 300);
  if (!signedUrl) {
    return NextResponse.json(
      { error: "Gagal menyiapkan unduhan voucher." },
      { status: 500 },
    );
  }

  return NextResponse.redirect(signedUrl);
}
