import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  Star,
  Ticket,
  Users,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Badge, Button, Skeleton } from "@/components/ui";
import { BusGallery } from "@/components/bus/BusGallery";
import { TerminalInfoCard } from "@/components/bus/TerminalInfoCard";
import { FallbackImage } from "@/components/shared/FallbackImage";
import { ReviewsSection, ReviewsSkeleton } from "@/components/shared/ReviewsSection";
import { TodayDate } from "@/components/shared/TodayDate";
import { getBuses, getBusById } from "@/lib/data/catalog";
import {
  durasiPerjalanan,
  formatRupiah,
  formatWaktu,
} from "@/lib/utils";
import { SITE_NAME } from "@/lib/constants";

type Params = Promise<{ id: string }>;

export async function generateStaticParams() {
  const buses = await getBuses();
  return buses.slice(0, 50).map((bus) => ({ id: bus.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const bus = await getBusById(id);
  if (!bus) return { title: `Bus Tidak Ditemukan | ${SITE_NAME}` };
  return {
    title: `${bus.name} - ${bus.origin} ke ${bus.destination} | ${SITE_NAME}`,
  };
}

export default function BusDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<BusDetailSkeleton />}>
      <BusDetailContent params={params} />
    </Suspense>
  );
}

async function BusDetailContent({ params }: { params: Params }) {
  const { id } = await params;
  const bus = await getBusById(id);

  if (!bus) notFound();

  const po = bus.company;
  const durasi = durasiPerjalanan(bus.departure_time, bus.arrival_time);

  return (
    <Container className="py-8">
      <Link
        href="/bus"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar bus
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BusGallery
            photos={bus.photos}
            name={bus.name}
            companyName={po?.name}
            companySlug={po?.slug}
            alt={
              po
                ? `Bus ${bus.name} PO ${po.name}`
                : `Bus ${bus.name}`
            }
          />

          {po && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                <FallbackImage
                  src={po.logo_url ?? bus.photos[0]?.src ?? null}
                  alt={`Logo PO ${po.name}`}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Perusahaan Otobus</p>
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  {po.name}
                  {po.rating !== null && (
                    <span className="flex items-center gap-0.5 text-sm font-medium text-amber-500">
                      <Star className="h-3.5 w-3.5 fill-amber-500" />
                      {po.rating}
                    </span>
                  )}
                </p>
                {po.description && (
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    {po.description}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{bus.name}</h1>
              <Badge variant="info">Kelas {bus.class}</Badge>
            </div>

            <div className="mt-6 grid gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-slate-400">Keberangkatan</p>
                  <p className="font-semibold text-slate-800">
                    {formatWaktu(bus.departure_time)} - {bus.origin}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <Clock className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-slate-400">Kedatangan</p>
                  <p className="font-semibold text-slate-800">
                    {formatWaktu(bus.arrival_time)} - {bus.destination}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-slate-400">Kapasitas</p>
                  <p className="font-semibold text-slate-800">
                    {bus.total_seats} kursi
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary">
                  <Ticket className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-slate-400">Rute</p>
                  <p className="flex items-center gap-1 font-semibold text-slate-800">
                    {bus.origin} <ArrowRight className="h-3 w-3" />{" "}
                    {bus.destination}
                  </p>
                </div>
              </div>
            </div>

            <TerminalInfoCard bus={bus} />

            <div className="mt-6">
              <h2 className="text-lg font-semibold text-slate-900">
                Tentang Perjalanan
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Nikmati perjalanan nyaman bersama{" "}
                {po ? po.name : bus.name} dengan kelas {bus.class} dari{" "}
                {bus.origin} menuju {bus.destination}. Berangkat pukul{" "}
                {formatWaktu(bus.departure_time)} dan tiba sekitar pukul{" "}
                {formatWaktu(bus.arrival_time)}
                {durasi && (
                  <>
                    {" "}
                    (perkiraan durasi {durasi})
                  </>
                )}
                . Pilih kursi favorit Anda saat melakukan pemesanan.
              </p>
            </div>

            <div className="mt-8">
              <Suspense fallback={<ReviewsSkeleton />}>
                <ReviewsSection type="bus" itemId={bus.id} />
              </Suspense>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs text-slate-400">Harga per kursi</p>
              <p className="text-3xl font-extrabold text-primary">
                {formatRupiah(bus.price)}
              </p>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <div className="flex justify-between">
                <span>Tanggal</span>
                <span className="font-semibold text-slate-800">
                  <TodayDate />
                </span>
              </div>
              <div className="flex justify-between">
                <span>Kelas</span>
                <span className="font-semibold text-slate-800">
                  {bus.class}
                </span>
              </div>
              {po && (
                <div className="flex justify-between gap-3">
                  <span>PO</span>
                  <span className="text-right font-semibold text-slate-800">
                    {po.name}
                  </span>
                </div>
              )}
              {durasi && (
                <div className="flex justify-between gap-3">
                  <span>Durasi</span>
                  <span className="text-right font-semibold text-slate-800">
                    {durasi}
                  </span>
                </div>
              )}
            </div>
            <Link href={`/booking/bus/${bus.id}`} className="block">
              <Button size="lg" className="w-full justify-center">
                <Ticket className="h-4 w-4" /> Pesan Sekarang
              </Button>
            </Link>
            <p className="text-center text-xs text-slate-400">
              Konfirmasi instan &middot; Pembayaran aman
            </p>
          </div>
        </aside>
      </div>
    </Container>
  );
}

function BusDetailSkeleton() {
  return (
    <Container className="py-8">
      <Skeleton className="h-4 w-40" />
      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
