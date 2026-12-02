import { CONTACT, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site-config";

export { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE };

export const WHATSAPP_NUMBER = CONTACT.whatsapp;
export const CONTACT_EMAIL = CONTACT.email;
export const CONTACT_PHONE = CONTACT.phone;
export const CONTACT_ADDRESS = CONTACT.address;

export const NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/bus", label: "Bus" },
  { href: "/hotel", label: "Hotel" },
  { href: "/tour", label: "Paket Tour" },
  { href: "/cs", label: "Bantuan" },
] as const;

export const BUS_CLASSES = [
  "Ekonomi",
  "Bisnis",
  "Eksekutif",
  "Super Executive",
  "Sleeper",
] as const;

export const KOTA_LIST = [
  "Jakarta",
  "Bandung",
  "Yogyakarta",
  "Solo",
  "Semarang",
  "Surabaya",
  "Malang",
  "Denpasar",
  "Bali",
  "Medan",
  "Makassar",
  "Lombok",
  "Balikpapan",
] as const;

export const HOTEL_BINTANG = [5, 4, 3, 2, 1] as const;

/**
 * Jam penjemputan paket tour — SATU-SATUNYA sumber pilihan yang diizinkan.
 * Dipakai bersama oleh form, validasi zod, tampilan, admin, dan RPC database.
 */
export const TOUR_PICKUP_TIMES = ["04:00", "09:00", "23:00"] as const;

export type TourPickupTime = (typeof TOUR_PICKUP_TIMES)[number];

const TOUR_PICKUP_TIME_KETERANGAN: Record<TourPickupTime, string> = {
  "04:00": "Dini hari",
  "09:00": "Pagi",
  "23:00": "Malam",
};

/** Label kartu radio: "04.00 WIB - Dini hari", dll. */
export function pickupTimeLabel(value: TourPickupTime): string {
  const [jam, menit] = value.split(":");
  return `${jam}.${menit} WIB - ${TOUR_PICKUP_TIME_KETERANGAN[value]}`;
}
