import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";
import { getLegalPage } from "@/lib/data/legal";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Kebijakan Pembatalan | ${SITE_NAME}`,
};

export default async function KebijakanPembatalanPage() {
  const page = await getLegalPage("kebijakan-pembatalan");
  return <LegalPageView page={page} currentSlug="kebijakan-pembatalan" />;
}
