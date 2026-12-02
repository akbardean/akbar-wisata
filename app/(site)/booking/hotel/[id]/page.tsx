import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, MapPin } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Badge, Skeleton } from "@/components/ui";
import { HotelBookingForm } from "@/components/booking/HotelBookingForm";
import { getHotelById, getRoomsByHotel } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/auth";
import { SITE_NAME } from "@/lib/constants";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ room?: string }>;

export const metadata: Metadata = {
  title: `Pemesanan Hotel | ${SITE_NAME}`,
};

export default function BookingHotelPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <BookingHotelContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BookingHotelContent({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  await connection();

  const { id } = await params;
  const { room: roomParam } = await searchParams;

  // Ketiganya independen (kamar difilter langsung dari `id`).
  const [user, hotel, rooms] = await Promise.all([
    getCurrentUser(),
    getHotelById(id),
    getRoomsByHotel(id),
  ]);
  if (!user) redirect(`/login?redirectTo=/booking/hotel/${id}`);
  if (!hotel) notFound();

  return (
    <Container className="py-8">
      <Link
        href={`/hotel/${hotel.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke detail hotel
      </Link>

      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        Pemesanan Hotel
      </h1>

      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-24 sm:w-40">
          <Image
            src={hotel.image_url ?? "/placeholder.svg"}
            alt={hotel.name}
            fill
            sizes="160px"
            className="object-cover"
          />
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-900">{hotel.name}</h2>
            <Badge variant="warning">{hotel.rating.toFixed(1)} / 5</Badge>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <MapPin className="h-4 w-4 text-accent-dark" />
            {hotel.address}
          </p>
        </div>
      </div>

      <div className="mt-8">
        {rooms.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada kamar tersedia untuk hotel ini.
          </p>
        ) : (
          <HotelBookingForm
            hotel={hotel}
            rooms={rooms}
            initialRoomId={roomParam}
            phoneVerified={Boolean(user.profile?.phone_verified_at)}
            initialPhone={user.profile?.phone}
            redirectTo={`/booking/hotel/${id}`}
          />
        )}
      </div>
    </Container>
  );
}

function BookingSkeleton() {
  return (
    <Container className="py-8">
      <Skeleton className="h-4 w-44" />
      <Skeleton className="mt-4 h-8 w-64" />
      <Skeleton className="mt-6 h-32 w-full rounded-2xl" />
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <Skeleton className="h-96 w-full rounded-2xl lg:col-span-2" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
