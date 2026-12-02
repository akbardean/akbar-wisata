import type { Metadata } from "next";
import { Suspense } from "react";
import { TourListClient } from "@/components/tour/TourListClient";
import { getTours } from "@/lib/data/catalog";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Paket Tour | ${SITE_NAME}`,
};

export default async function TourPage() {
  const tours = await getTours();

  return (
    <Suspense fallback={null}>
      <TourListClient tours={tours} />
    </Suspense>
  );
}
