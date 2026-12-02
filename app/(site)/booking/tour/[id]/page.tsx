import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, Clock, MapPin } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Badge, Skeleton } from "@/components/ui";
import { TourBookingForm } from "@/components/booking/TourBookingForm";
import { getTourById } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/auth";
import { formatRupiah } from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";

type Params = Promise<{ id: string }>;

export const metadata: Metadata = {
  title: `Pemesanan Paket Tour | ${SITE_NAME}`,
};

export default function BookingTourPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <BookingTourContent params={params} />
    </Suspense>
  );
}

async function BookingTourContent({ params }: { params: Params }) {
  // auth-js memanggil Date.now() saat memverifikasi token; tunda ke request time.
  await connection();

  const { id } = await params;

  const [user, tour] = await Promise.all([
    getCurrentUser(),
    getTourById(id),
  ]);
  if (!user) redirect(`/login?redirectTo=/booking/tour/${id}`);
  if (!tour) notFound();

  return (
    <Container className="py-8">
      <Link
        href={`/tour/${tour.slug}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke detail paket
      </Link>

      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        Pemesanan Paket Tour
      </h1>

      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-24 sm:w-40">
          <Image
            src={tour.image_url ?? "/placeholder.svg"}
            alt={tour.title}
            fill
            sizes="160px"
            className="object-cover"
          />
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-900">{tour.title}</h2>
            <Badge variant="success">{tour.duration}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <MapPin className="h-4 w-4 text-accent-dark" />
            {tour.destination}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-primary">
            <Clock className="h-3.5 w-3.5" />
            {formatRupiah(tour.price)} / orang
          </p>
        </div>
      </div>

      <div className="mt-8">
        <TourBookingForm
          tour={tour}
          phoneVerified={Boolean(user.profile?.phone_verified_at)}
          initialPhone={user.profile?.phone}
          redirectTo={`/booking/tour/${id}`}
        />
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
        <Skeleton className="h-80 w-full rounded-2xl lg:col-span-2" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
