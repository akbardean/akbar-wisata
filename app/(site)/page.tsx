import type { Metadata } from "next";
import { Suspense } from "react";
import { HeroSection } from "@/components/home/HeroSection";
import { PopularDestinations } from "@/components/home/PopularDestinations";
import { TourPackageSection } from "@/components/home/TourPackageSection";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";
import { Testimonials } from "@/components/home/Testimonials";
import { CTASection } from "@/components/home/CTASection";
import { ListSkeleton, Skeleton } from "@/components/ui";
import { getTours } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Akbar Wisata - Jelajahi Indonesia, Ciptakan Kenangan",
};

async function ToursStream() {
  const tours = await getTours();
  return <TourPackageSection tours={tours} />;
}

function ToursSkeleton() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <Skeleton className="h-7 w-64" />
      <div className="mt-6">
        <ListSkeleton count={3} />
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <PopularDestinations />
      <Suspense fallback={<ToursSkeleton />}>
        <ToursStream />
      </Suspense>
      <WhyChooseUs />
      <Testimonials />
      <CTASection />
    </>
  );
}
