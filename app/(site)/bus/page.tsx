import { Metadata } from "next";
import { Suspense } from "react";
import { BusListClient } from "@/components/bus/BusListClient";
import { getBuses, getBusCompanies } from "@/lib/data/catalog";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Tiket Bus | ${SITE_NAME}`,
};

export default async function BusPage() {
  const [buses, companies] = await Promise.all([
    getBuses(),
    getBusCompanies(),
  ]);

  return (
    <Suspense fallback={null}>
      <BusListClient initialBuses={buses} companies={companies} />
    </Suspense>
  );
}
