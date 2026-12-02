import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Compass } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button, EmptyState, ListSkeleton } from "@/components/ui";
import { BookingCard } from "@/components/booking/BookingCard";
import { getAuthSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BOOKING_WITH_TERMINALS_SELECT } from "@/lib/data/booking-select";
import { isSupabaseConfigured } from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";
import type { BookingWithTerminals } from "@/types";

export const metadata: Metadata = {
  title: `Riwayat Pesanan | ${SITE_NAME}`,
};

export default function RiwayatPage() {
  return (
    <Suspense fallback={<RiwayatSkeleton />}>
      <RiwayatContent />
    </Suspense>
  );
}

async function RiwayatContent() {
  await connection();

  const supabase = await createClient();
  if (!supabase) {
    if (!isSupabaseConfigured()) redirect("/login");
    return null;
  }

  const user = await getAuthSession();
  if (!user) redirect("/login?redirectTo=/riwayat");

  const [bookingsRes, reviewRows] = await Promise.all([
    supabase
      .from("bookings")
      .select(BOOKING_WITH_TERMINALS_SELECT)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("reviews")
      .select("booking_id")
      .eq("user_id", user.id)
      .limit(500),
  ]);

  const bookings = (bookingsRes.data ?? []) as unknown as BookingWithTerminals[];
  const reviewedIds = new Set(
    (reviewRows.data ?? [])
      .map((r) => r.booking_id)
      .filter((id): id is string => Boolean(id)),
  );

  const aktif = bookings.filter((b) => b.status !== "dibatalkan");
  const selesai = bookings.filter((b) => b.status === "dibatalkan");

  return (
    <Container className="py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Riwayat Pesanan</h1>
        <p className="text-sm text-slate-500">
          Kelola dan pantau semua pesanan perjalanan Anda.
        </p>
      </div>

      {bookings.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Belum ada pesanan"
            description="Anda belum melakukan pemesanan. Mulai jelajahi paket wisata kami."
            action={
              <Link href="/tour">
                <Button>
                  <Compass className="h-4 w-4" /> Lihat Paket Tour
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          <section className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
              Pesanan Aktif
            </h2>
            {aktif.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                Tidak ada pesanan aktif.
              </p>
            ) : (
              aktif.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  reviewed={reviewedIds.has(booking.id)}
                />
              ))
            )}
          </section>

          {selesai.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                Dibatalkan
              </h2>
              {selesai.map((booking) => (
                <BookingCard key={booking.id} booking={booking} />
              ))}
            </section>
          )}
        </div>
      )}
    </Container>
  );
}

function RiwayatSkeleton() {
  return (
    <Container className="py-10">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="mt-8">
        <ListSkeleton count={3} />
      </div>
    </Container>
  );
}
