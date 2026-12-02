import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CheckCircle2, CreditCard, XCircle } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button, ListSkeleton } from "@/components/ui";
import { PaymentCountdown } from "@/components/payment/PaymentCountdown";
import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge";
import { PaymentSummary } from "@/components/payment/PaymentSummary";
import { BookingTerminalInfo } from "@/components/booking/BookingTerminalInfo";
import { PickupPointCard } from "@/components/tour/PickupPointCard";
import { PayButton } from "@/components/payment/PayButton";
import { createClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth";
import { BOOKING_WITH_TERMINALS_SELECT } from "@/lib/data/booking-select";
import {
  midtransClientKey,
  midtransReady,
  snapScriptUrl,
} from "@/lib/midtrans";
import { isSupabaseConfigured, paymentKedaluwarsa } from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";
import type { BookingWithTerminals } from "@/types";

type Params = Promise<{ bookingId: string }>;

export const metadata: Metadata = {
  title: `Pembayaran | ${SITE_NAME}`,
};

export default function PembayaranPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PembayaranSkeleton />}>
      <PembayaranContent params={params} />
    </Suspense>
  );
}

function PembayaranSkeleton() {
  return (
    <Container className="py-10">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="mt-8">
        <ListSkeleton count={2} />
      </div>
    </Container>
  );
}

async function PembayaranContent({ params }: { params: Params }) {
  await connection();

  const { bookingId } = await params;

  const supabase = await createClient();
  if (!supabase) {
    redirect(isSupabaseConfigured() ? "/riwayat" : "/login");
  }

  const user = await getAuthSession();
  if (!user) {
    redirect(`/login?redirectTo=/pembayaran/${bookingId}`);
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
  const ready = midtransReady();
  const kedaluwarsa = paymentKedaluwarsa(typed.payment_expires_at);
  const sudahBayar = typed.payment_status === "paid";

  return (
    <Container className="py-10">
      {ready && (
        <Script
          src={snapScriptUrl()}
          data-client-key={midtransClientKey()}
          strategy="lazyOnload"
        />
      )}

      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Pembayaran</h1>
        <p className="text-sm text-slate-500">
          Selesaikan pembayaran untuk mengaktifkan pesanan Anda.
        </p>
      </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <PaymentSummary booking={typed} />
            <BookingTerminalInfo booking={typed} />
            {typed.type === "tour" && (
              <PickupPointCard
                bookingId={typed.id}
                type={typed.type}
                pickup={typed}
                startDate={typed.start_date}
                canEdit={typed.status === "pending" && !sudahBayar}
              />
            )}
            <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">Status pembayaran</span>
                <PaymentStatusBadge status={typed.payment_status} />
              </div>
              {typed.paid_at && (
                <span className="text-xs text-slate-400">
                  Dibayar {new Date(typed.paid_at).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              )}
            </div>
          </div>

        <aside>
          <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            {sudahBayar ? (
              <>
                <div className="flex items-center gap-2 text-green-700">
                  <CheckCircle2 className="h-5 w-5" />
                  <p className="font-semibold">Pembayaran lunas</p>
                </div>
                <p className="text-sm text-slate-500">
                  Pesanan Anda sudah dikonfirmasi. Terima kasih!
                </p>
                <Link href={`/pembayaran/${typed.id}/selesai`} className="block">
                  <Button className="w-full justify-center">Lihat Detail</Button>
                </Link>
              </>
            ) : kedaluwarsa || typed.payment_status === "expired" ? (
              <>
                <div className="flex items-center gap-2 text-red-600">
                  <XCircle className="h-5 w-5" />
                  <p className="font-semibold">Pembayaran kedaluwarsa</p>
                </div>
                <p className="text-sm text-slate-500">
                  Batas waktu pembayaran telah berakhir. Silakan buat pesanan
                  baru.
                </p>
                <Link href="/riwayat" className="block">
                  <Button variant="outline" className="w-full justify-center">
                    Lihat Riwayat
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <PaymentCountdown expiresAt={typed.payment_expires_at} />
                {ready ? (
                  <PayButton bookingId={typed.id} />
                ) : (
                  <div className="rounded-xl bg-slate-50 p-4 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      Pembayaran belum dikonfigurasi
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Hubungi admin untuk menyelesaikan pesanan ini.
                    </p>
                  </div>
                )}
                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
                  <CreditCard className="h-3.5 w-3.5" /> Pembayaran aman
                  melalui Midtrans
                </p>
              </>
            )}
          </div>
        </aside>
      </div>
    </Container>
  );
}
