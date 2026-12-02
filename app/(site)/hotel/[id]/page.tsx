import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Check, MapPin, Star } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Badge, Skeleton } from "@/components/ui";
import { RoomCard } from "@/components/hotel/HotelCard";
import { ReviewsSection, ReviewsSkeleton } from "@/components/shared/ReviewsSection";
import { getHotelById, getHotels, getRoomsByHotel } from "@/lib/data/catalog";
import { SITE_NAME } from "@/lib/constants";

type Params = Promise<{ id: string }>;

export async function generateStaticParams() {
  const hotels = await getHotels();
  return hotels.slice(0, 50).map((hotel) => ({ id: hotel.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const hotel = await getHotelById(id);
  if (!hotel) return { title: `Hotel Tidak Ditemukan | ${SITE_NAME}` };
  return { title: `${hotel.name} - ${hotel.city} | ${SITE_NAME}` };
}

export default function HotelDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<HotelDetailSkeleton />}>
      <HotelDetailContent params={params} />
    </Suspense>
  );
}

async function HotelDetailContent({ params }: { params: Params }) {
  const { id } = await params;
  const [hotel, rooms] = await Promise.all([
    getHotelById(id),
    getRoomsByHotel(id),
  ]);

  if (!hotel) notFound();

  return (
    <Container className="py-8">
      <Link
        href="/hotel"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar hotel
      </Link>

      <div className="mt-4">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-100 sm:aspect-[21/9]">
          <Image
            src={hotel.image_url ?? "/placeholder.svg"}
            alt={hotel.name}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>

        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{hotel.name}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 text-accent-dark" />
              {hotel.address}
            </p>
          </div>
          <Badge variant="warning" className="text-sm">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {hotel.rating.toFixed(1)} / 5
          </Badge>
        </div>

        {hotel.description && (
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600">
            {hotel.description}
          </p>
        )}

        {hotel.facilities && hotel.facilities.length > 0 && (
          <div className="mt-6">
            <h2 className="text-lg font-semibold text-slate-900">Fasilitas</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {hotel.facilities.map((fasilitas) => (
                <span
                  key={fasilitas}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600"
                >
                  <Check className="h-3.5 w-3.5 text-primary" />
                  {fasilitas}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8">
          <h2 className="text-lg font-semibold text-slate-900">Pilih Kamar</h2>
          {rooms.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Belum ada kamar tersedia untuk hotel ini.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {rooms.map((room) => (
                <RoomCard key={room.id} room={room} />
              ))}
            </div>
          )}
        </div>

        <div className="mt-8">
          <Suspense fallback={<ReviewsSkeleton />}>
            <ReviewsSection type="hotel" itemId={hotel.id} />
          </Suspense>
        </div>
      </div>
    </Container>
  );
}

function HotelDetailSkeleton() {
  return (
    <Container className="py-8">
      <Skeleton className="h-4 w-44" />
      <Skeleton className="mt-4 aspect-[21/9] w-full rounded-2xl" />
      <Skeleton className="mt-6 h-8 w-2/3" />
      <div className="mt-8 space-y-4">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
