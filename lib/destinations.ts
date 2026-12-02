import { KOTA_LIST } from "@/lib/constants";

export interface Destination {
  name: string;
  tagline: string;
  image: string;
  alt: string;
}

export const DESTINASI: Destination[] = [
  {
    name: "Bali",
    tagline: "Pulau Dewata",
    image: "/images/destinations/bali.jpg",
    alt: "Pura Tanah Lot di tepi laut Bali",
  },
  {
    name: "Yogyakarta",
    tagline: "Kota Budaya",
    image: "/images/destinations/yogyakarta.jpg",
    alt: "Candi Borobudur di Yogyakarta",
  },
  {
    name: "Lombok",
    tagline: "Pesona Bahari",
    image: "/images/destinations/lombok.jpg",
    alt: "Pantai Kuta Lombok dengan hamparan bukit hijau",
  },
  {
    name: "Bandung",
    tagline: "Udara Sejuk",
    image: "/images/destinations/bandung.jpg",
    alt: "Kawah Putih di Bandung",
  },
  {
    name: "Danau Toba",
    tagline: "Keajaiban Alam",
    image: "/images/destinations/danau-toba.jpg",
    alt: "Panorama Danau Toba dari Ajibata",
  },
];

const EXTRA_MEDIA: Destination[] = [
  {
    name: "Raja Ampat",
    tagline: "Surga Bawah Laut",
    image: "/images/destinations/raja-ampat.jpg",
    alt: "Bukit karst Piaynemo di Raja Ampat",
  },
  {
    name: "Bromo",
    tagline: "Matahari Terbit",
    image: "/images/destinations/bromo.jpg",
    alt: "Kawah Gunung Bromo saat matahari terbit",
  },
  {
    name: "Labuan Bajo",
    tagline: "Gerbang Komodo",
    image: "/images/destinations/labuan-bajo.jpg",
    alt: "Bukit Padar di Taman Nasional Komodo",
  },
];

const ALL_MEDIA = [...DESTINASI, ...EXTRA_MEDIA];

export function destinationMedia(
  name: string,
): { image: string; alt: string } | undefined {
  const key = name.trim().toLowerCase();
  if (!key) return undefined;
  const found = ALL_MEDIA.find((d) => d.name.toLowerCase() === key);
  return found ? { image: found.image, alt: found.alt } : undefined;
}

export const DESTINATION_LIST: string[] = Array.from(
  new Set([...KOTA_LIST, ...ALL_MEDIA.map((d) => d.name)]),
);
