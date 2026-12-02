import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, Clock } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Badge, Skeleton } from "@/components/ui";
import { BusBookingForm } from "@/components/booking/BusBookingForm";
import { BusPhoto } from "@/components/bus/BusPhoto";
import { TerminalInfoCard } from "@/components/bus/TerminalInfoCard";
import { getBusById } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/auth";
import { formatRupiah, formatWaktu } from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";

type Params = Promise<{ id: string }>;

export const metadata: Metadata = {
  title: `Pemesanan Bus | ${SITE_NAME}`,
};

export default function BookingBusPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <BookingBusContent params={params} />
    </Suspense>
  );
}

async function BookingBusContent({ params }: { params: Params }) {
  await connection();

  const { id } = await params;
  // Keduanya independen: jalankan paralel agar tidak waterfall.
  const [user, bus] = await Promise.all([
    getCurrentUser(),
    getBusById(id),
  ]);
  if (!user) redirect(`/login?redirectTo=/booking/bus/${id}`);
  if (!bus) notFound();

  return (
    <Container className="py-8">
      <Link
        href={`/bus/${bus.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke detail bus
      </Link>

      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        Pemesanan Tiket Bus
      </h1>

      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-24 sm:w-40">
          <BusPhoto
            photos={bus.photos}
            name={bus.name}
            companyName={bus.company?.name}
            companySlug={bus.company?.slug}
            alt={bus.name}
            sizes="160px"
          />
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-900">{bus.name}</h2>
            <Badge variant="info">Kelas {bus.class}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <Clock className="h-4 w-4" />
            {formatWaktu(bus.departure_time)} {bus.origin} →{" "}
            {formatWaktu(bus.arrival_time)} {bus.destination}
          </p>
          <p className="mt-1 text-sm font-semibold text-primary">
            {formatRupiah(bus.price)} / kursi
          </p>
        </div>
      </div>

      <div className="mt-6">
        <TerminalInfoCard bus={bus} />
      </div>

      <div className="mt-8">
        <BusBookingForm
          bus={bus}
          phoneVerified={Boolean(user.profile?.phone_verified_at)}
          initialPhone={user.profile?.phone}
          redirectTo={`/booking/bus/${id}`}
        />
      </div>
    </Container>
  );
}

function BookingSkeleton() {
  return (
    <Container className="py-8">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-4 h-8 w-64" />
      <Skeleton className="mt-6 h-32 w-full rounded-2xl" />
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <Skeleton className="h-96 w-full rounded-2xl lg:col-span-2" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
