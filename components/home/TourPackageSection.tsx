import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";
import { Container } from "@/components/layout/Container";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { TourCard } from "@/components/tour/TourCard";
import type { TourPackage } from "@/types";

export function TourPackageSection({ tours }: { tours: TourPackage[] }) {
  const featured = tours.slice(0, 3);

  return (
    <section className="bg-slate-50 py-16 sm:py-20">
      <Container>
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading
            align="left"
            eyebrow="Paket Tour"
            title="Paket Wisata Pilihan"
            description="Itinerary lengkap dan harga transparan untuk liburan tanpa repot."
          />
          <Link href="/tour" className="shrink-0">
            <Button variant="outline" size="sm">
              Lihat semua
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {featured.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title="Belum ada paket tour"
              description="Paket wisata akan segera hadir. Silakan cek kembali nanti."
            />
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
