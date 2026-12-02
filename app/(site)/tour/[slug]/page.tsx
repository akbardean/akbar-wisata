import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  MapPin,
  Users,
  X,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Badge, Button, Skeleton } from "@/components/ui";
import { TourGallery } from "@/components/tour/TourGallery";
import { ReviewsSection, ReviewsSkeleton } from "@/components/shared/ReviewsSection";
import { getTourBySlug, getTours } from "@/lib/data/catalog";
import { formatRupiah } from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";
import type { ItineraryItem } from "@/types";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const tours = await getTours();
  return tours.slice(0, 50).map((tour) => ({ slug: tour.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const tour = await getTourBySlug(slug);
  if (!tour) return { title: `Tour Tidak Ditemukan | ${SITE_NAME}` };
  return {
    title: `${tour.title} | ${SITE_NAME}`,
    description: tour.description ?? undefined,
  };
}

export default function TourDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<TourDetailSkeleton />}>
      <TourDetailContent params={params} />
    </Suspense>
  );
}

async function TourDetailContent({ params }: { params: Params }) {
  const { slug } = await params;
  const tour = await getTourBySlug(slug);

  if (!tour) notFound();

  const itinerary = (tour.itinerary as ItineraryItem[] | null) ?? [];

  return (
    <Container className="py-8">
      <Link
        href="/tour"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar tour
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TourGallery images={tour.images ?? []} title={tour.title} />

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                {tour.title}
              </h1>
              <Badge variant="success">{tour.duration}</Badge>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 text-accent-dark" />
              {tour.destination}
            </p>
            {tour.description && (
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                {tour.description}
              </p>
            )}
          </div>

          {itinerary.length > 0 && (
            <div className="mt-8">
              <h2 className="text-lg font-semibold text-slate-900">
                Itinerary Perjalanan
              </h2>
              <ol className="mt-4 space-y-4 border-l-2 border-dashed border-primary-200 pl-6">
                {itinerary.map((item, index) => (
                  <li key={`${item.day}-${index}`} className="relative">
                    <span className="absolute -left-[31px] flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent-dark">
                      {item.day}
                    </p>
                    <p className="font-semibold text-slate-800">
                      {item.title}
                    </p>
                    <p className="text-sm text-slate-500">
                      {item.description}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {tour.includes && tour.includes.length > 0 && (
              <div className="rounded-2xl border border-green-100 bg-green-50/50 p-5">
                <h3 className="font-semibold text-slate-800">
                  Sudah Termasuk
                </h3>
                <ul className="mt-3 space-y-2">
                  {tour.includes.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm text-slate-600"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {tour.excludes && tour.excludes.length > 0 && (
              <div className="rounded-2xl border border-red-100 bg-red-50/50 p-5">
                <h3 className="font-semibold text-slate-800">
                  Tidak Termasuk
                </h3>
                <ul className="mt-3 space-y-2">
                  {tour.excludes.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm text-slate-600"
                    >
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-8">
            <Suspense fallback={<ReviewsSkeleton />}>
              <ReviewsSection type="tour" itemId={tour.id} />
            </Suspense>
          </div>
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs text-slate-400">Harga per orang</p>
              <p className="text-3xl font-extrabold text-primary">
                {formatRupiah(tour.price)}
              </p>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-slate-400" /> Durasi
                </span>
                <span className="font-semibold text-slate-800">
                  {tour.duration}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-400" /> Min. peserta
                </span>
                <span className="font-semibold text-slate-800">2 orang</span>
              </div>
            </div>
            <Link href={`/booking/tour/${tour.id}`} className="block">
              <Button size="lg" className="w-full justify-center">
                Pesan Paket Ini
              </Button>
            </Link>
            <p className="text-center text-xs text-slate-400">
              Konsultasi gratis sebelum memesan
            </p>
          </div>
        </aside>
      </div>
    </Container>
  );
}

function TourDetailSkeleton() {
  return (
    <Container className="py-8">
      <Skeleton className="h-4 w-44" />
      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
