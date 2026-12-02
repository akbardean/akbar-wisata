import type { BusPhoto, BusWithCompany } from "@/types";

// Sumber tunggal data PO (perusahaan otobus): nama, slug, warna fallback,
// dan daftar foto armada beserta alt/credit/license.
//
// Foto statis disimpan di public/images/bus/<slug>/bus-1.jpg (wajib) dan
// bus-2.jpg / bus-3.jpg (opsional). Keberadaan file dicek di server oleh
// lib/data/catalog.ts, jadi daftar di sini boleh memuat foto yang belum ada.
//
// credit & license TIDAK diisi otomatis. Isi hanya setelah Anda memakai foto
// berlisensi jelas (Wikimedia Commons, Unsplash, Pexels, atau foto sendiri).
export interface BusCompanyInfo {
  name: string;
  slug: string;
  /** Warna khas PO untuk kartu fallback saat foto belum tersedia. */
  color: string;
  images: BusPhoto[];
}

const photos = (slug: string, name: string): BusPhoto[] => [
  { src: `/images/bus/${slug}/bus-1.jpg`, alt: `Armada PO ${name}` },
  { src: `/images/bus/${slug}/bus-2.jpg`, alt: `Armada PO ${name} - tampak samping` },
  { src: `/images/bus/${slug}/bus-3.jpg`, alt: `Armada PO ${name} - interior` },
];

export const BUS_COMPANIES: BusCompanyInfo[] = [
  {
    name: "Sinar Jaya",
    slug: "sinar-jaya",
    color: "#0f2a4a",
    images: photos("sinar-jaya", "Sinar Jaya"),
  },
  {
    name: "Rosalia Indah",
    slug: "rosalia-indah",
    color: "#7f1d1d",
    images: photos("rosalia-indah", "Rosalia Indah"),
  },
  {
    name: "Harapan Jaya",
    slug: "harapan-jaya",
    color: "#1e3a8a",
    images: photos("harapan-jaya", "Harapan Jaya"),
  },
  {
    name: "Haryanto",
    slug: "haryanto",
    color: "#991b1b",
    images: photos("haryanto", "Haryanto"),
  },
  {
    name: "Gunung Harta",
    slug: "gunung-harta",
    color: "#14532d",
    images: photos("gunung-harta", "Gunung Harta"),
  },
  {
    name: "Pahala Kencana",
    slug: "pahala-kencana",
    color: "#1e293b",
    images: photos("pahala-kencana", "Pahala Kencana"),
  },
  {
    name: "Lorena",
    slug: "lorena",
    color: "#1e40af",
    images: photos("lorena", "Lorena"),
  },
];

export function busCompanyInfo(
  key: string | null | undefined,
): BusCompanyInfo | undefined {
  const value = key?.trim().toLowerCase();
  if (!value) return undefined;
  return BUS_COMPANIES.find(
    (c) => c.slug === value || c.name.toLowerCase() === value,
  );
}

/** Inisial untuk kartu fallback, mis. "Sinar Jaya" -> "SJ". */
export function busCompanyInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Foto utama bus: foto jadwal (admin) > foto PO (upload admin) > foto statis.
 * Daftar `photos` sudah dirakit dan difilter di lib/data/catalog.ts.
 */
export function busImage(
  bus: Pick<BusWithCompany, "image_url" | "photos">,
): string | null {
  const own = bus.image_url?.trim();
  return bus.photos?.[0]?.src ?? (own ? own : null);
}
