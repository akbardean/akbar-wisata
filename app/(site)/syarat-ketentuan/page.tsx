import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";
import { getLegalPage } from "@/lib/data/legal";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Syarat & Ketentuan | ${SITE_NAME}`,
};

export default async function SyaratKetentuanPage() {
  const page = await getLegalPage("syarat-ketentuan");
  return <LegalPageView page={page} currentSlug="syarat-ketentuan" />;
}
