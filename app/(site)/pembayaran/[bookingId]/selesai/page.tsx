import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Undo2,
  XCircle,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button, ListSkeleton } from "@/components/ui";
import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge";
import { BookingTerminalInfo } from "@/components/booking/BookingTerminalInfo";
import { createClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth";
import { BOOKING_WITH_TERMINALS_SELECT } from "@/lib/data/booking-select";
import {
  formatJadwalJemput,
  formatJamJemput,
  formatRupiah,
  formatTanggal,
  isSupabaseConfigured,
  jumlahBayar,
  paymentKedaluwarsa,
} from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";
import type { BookingWithTerminals } from "@/types";

type Params = Promise<{ bookingId: string }>;

export const metadata: Metadata = {
  title: `Hasil Pembayaran | ${SITE_NAME}`,
};

const RINGKASAN = {
  paid: {
    icon: CheckCircle2,
    iconClass: "text-green-600",
    title: "Pembayaran berhasil",
    description:
      "Terima kasih! Pembayaran Anda telah diterima dan pesanan dikonfirmasi.",
  },
  unpaid: {
    icon: Clock,
    iconClass: "text-amber-600",
    title: "Pembayaran menunggu konfirmasi",
    description:
      "Pembayaran Anda sedang diproses. Periksa kembali beberapa saat lagi.",
  },
  failed: {
    icon: XCircle,
    iconClass: "text-red-600",
    title: "Pembayaran gagal",
    description:
      "Pembayaran tidak dapat diproses. Silakan coba lagi atau pilih metode lain.",
  },
  expired: {
    icon: XCircle,
    iconClass: "text-red-600",
    title: "Pembayaran kedaluwarsa",
    description:
      "Batas waktu pembayaran telah berakhir. Silakan buat pesanan baru.",
  },
  refunded: {
    icon: Undo2,
    iconClass: "text-sky-600",
    title: "Pembayaran dikembalikan",
    description: "Dana Anda akan dikembalikan sesuai kebijakan pengembalian.",
  },
} as const;

export default function PembayaranSelesaiPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<SelesaiSkeleton />}>
      <SelesaiContent params={params} />
    </Suspense>
  );
}

function SelesaiSkeleton() {
  return (
    <Container className="py-16">
      <div className="mx-auto max-w-lg">
        <ListSkeleton count={2} />
      </div>
    </Container>
  );
}

async function SelesaiContent({ params }: { params: Params }) {
  await connection();

  const { bookingId } = await params;

  const supabase = await createClient();
  if (!supabase) {
    redirect(isSupabaseConfigured() ? "/riwayat" : "/login");
  }

  const user = await getAuthSession();
  if (!user) {
    redirect(`/login?redirectTo=/pembayaran/${bookingId}/selesai`);
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select(BOOKING_WITH_TERMINALS_SELECT)
    .eq("id", bookingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!booking) {
    redirect("/riwayat");
  }

  const typed = booking as unknown as BookingWithTerminals;
  const pickupJadwal =
    formatJadwalJemput(typed.start_date, typed.pickup_time) ||
    formatJamJemput(typed.pickup_time);
  const status = typed.payment_status;
  const ringkasan = RINGKASAN[status] ?? RINGKASAN.unpaid;
  const Icon = ringkasan.icon;
  const masihBisaBayar =
    typed.status === "pending" &&
    status !== "paid" &&
    status !== "expired" &&
    !paymentKedaluwarsa(typed.payment_expires_at);

  return (
    <Container className="py-16">
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-50">
            <Icon className={`h-7 w-7 ${ringkasan.iconClass}`} />
          </span>
          <div className="mt-4 flex items-center justify-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              {ringkasan.title}
            </h1>
            <PaymentStatusBadge status={status} />
          </div>
          <p className="mt-2 text-sm text-slate-500">{ringkasan.description}</p>

          <dl className="mt-6 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Pesanan</dt>
              <dd className="text-right font-semibold text-slate-800">
                {typed.item_name ?? "-"}
              </dd>
            </div>
            {typed.type === "tour" && (typed.pickup_city || typed.pickup_address) && (
              <div className="flex flex-col gap-1">
                <dt className="text-slate-500">Titik Jemput</dt>
                <dd className="text-sm text-slate-700">
                  {typed.pickup_city ? `${typed.pickup_city} — ` : ""}
                  {typed.pickup_address ?? "-"}
                  {typed.pickup_time ? ` · Jemput: ${pickupJadwal}` : ""}
                  {typed.pickup_notes ? ` · ${typed.pickup_notes}` : ""}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Total</dt>
              <dd className="text-right font-semibold text-primary">
                {formatRupiah(jumlahBayar(typed))}
              </dd>
            </div>
            {typed.payment_method && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Metode</dt>
                <dd className="text-right font-semibold capitalize text-slate-800">
                  {typed.payment_method.replace("_", " ")}
                </dd>
              </div>
            )}
            {typed.order_id && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-slate-500">No. Pembayaran</dt>
                <dd className="break-all text-right font-medium text-slate-700">
                  {typed.order_id}
                </dd>
              </div>
            )}
            {typed.paid_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Dibayar pada</dt>
                <dd className="text-right font-medium text-slate-700">
                  {formatTanggal(typed.paid_at, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-4 text-left">
            <BookingTerminalInfo booking={typed} />
          </div>

          <div className="mt-6 space-y-2">
            {status === "paid" ? (
              <Link href="/riwayat" className="block">
                <Button className="w-full justify-center">Lihat Riwayat</Button>
              </Link>
            ) : masihBisaBayar ? (
              <>
                <Link href={`/pembayaran/${typed.id}`} className="block">
                  <Button className="w-full justify-center">
                    <RefreshCw className="h-4 w-4" /> Kembali ke Pembayaran
                  </Button>
                </Link>
                <Link href="/riwayat" className="block">
                  <Button variant="outline" className="w-full justify-center">
                    Lihat Riwayat
                  </Button>
                </Link>
              </>
            ) : (
              <Link href="/riwayat" className="block">
                <Button className="w-full justify-center">Lihat Riwayat</Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </Container>
  );
}
