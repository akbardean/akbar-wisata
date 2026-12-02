import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { TOUR_PICKUP_TIMES, type TourPickupTime } from "@/lib/constants";
import type { DiscountStatus } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Rp0";
  }
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatTanggal(
  value: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...options,
  }).format(date);
}

export function formatTanggalISO(value: string | null | undefined): string {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "";
  return formatTanggal(new Date(year, month - 1, day));
}

export function formatWaktu(value: string | null | undefined): string {
  if (!value) return "-";
  const match = value.match(/^(\d{2}):(\d{2})/);
  if (match) return `${match[1]}.${match[2]}`;
  return value;
}

/** Nilai jam jemput yang benar-benar diizinkan (menoleransi format time DB "04:00:00"). */
export function pickupTimeValue(
  value: string | null | undefined,
): TourPickupTime | null {
  if (!value) return null;
  const match = value.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const candidate = `${match[1]}:${match[2]}`;
  return (TOUR_PICKUP_TIMES as readonly string[]).includes(candidate)
    ? (candidate as TourPickupTime)
    : null;
}

/** Tampilan jam jemput tour yang konsisten: "04.00 WIB". */
export function formatJamJemput(value: string | null | undefined): string {
  if (!value) return "-";
  const match = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return value.trim() || "-";
  return `${match[1].padStart(2, "0")}.${match[2]} WIB`;
}

/**
 * Tanggal berangkat + jam jemput dalam satu kalimat mudah dibaca:
 * "Rabu, 25 Nov 2026 pukul 04.00 WIB".
 */
export function formatJadwalJemput(
  tanggal: string | null | undefined,
  jam: string | null | undefined,
): string {
  const jamText = formatJamJemput(jam);
  if (jamText === "-") return "";
  if (!tanggal) return `pukul ${jamText}`;
  const [year, month, day] = tanggal.split("-").map(Number);
  if (!year || !month || !day) return `pukul ${jamText}`;
  // Gunakan tanggal lokal agar tidak bergeser karena parsing UTC.
  const tanggalText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
  return `${tanggalText} pukul ${jamText}`;
}

export function hitungMalam(
  checkIn: string | Date | null | undefined,
  checkOut: string | Date | null | undefined,
): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = end.getTime() - start.getTime();
  if (Number.isNaN(diff) || diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function slugify(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function durasiPerjalanan(
  departure: string | null | undefined,
  arrival: string | null | undefined,
): string | null {
  const dep = departure?.match(/^(\d{1,2}):(\d{2})/);
  const arr = arrival?.match(/^(\d{1,2}):(\d{2})/);
  if (!dep || !arr) return null;
  const depMinutes = Number(dep[1]) * 60 + Number(dep[2]);
  const arrMinutes = Number(arr[1]) * 60 + Number(arr[2]);
  let diff = arrMinutes - depMinutes;
  if (diff <= 0) diff += 24 * 60;
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  if (hours === 0) return `${minutes} menit`;
  if (minutes === 0) return `${hours} jam`;
  return `${hours} jam ${minutes} menit`;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      !url.includes("your-project-ref") &&
      !key.includes("your-anon-key"),
  );
}

export function dummyDataAktif(): boolean {
  return process.env.NEXT_PUBLIC_USE_DUMMY_DATA === "true";
}

export function tanggalHariIni(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Samarkan nomor E.164 untuk tampilan: +62 812-****-7890. */
export function maskPhone(value: string | null | undefined): string {
  if (!value) return "-";
  const digits = value.replace(/\D/g, "");
  if (!digits.startsWith("62")) return value;
  const national = digits.slice(2);
  if (national.length < 8) return `+62 ${national}`;
  return `+62 ${national.slice(0, 3)}-****-${national.slice(-4)}`;
}

/** Hanya izinkan path internal relatif (tidak boleh // atau /\ di awal). */
export function safeInternalPath(
  value: string | null | undefined,
  fallback = "/",
): string {
  if (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\") &&
    !value.includes("\\")
  ) {
    return value;
  }
  return fallback;
}

export function getInitials(name?: string | null): string {
  if (!name) return "AW";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function statusLabel(status: string): string {
  switch (status) {
    case "pending":
      return "Menunggu Pembayaran";
    case "dikonfirmasi":
      return "Dikonfirmasi";
    case "selesai":
      return "Selesai";
    case "dibatalkan":
      return "Dibatalkan";
    default:
      return status;
  }
}

export function paymentStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "unpaid":
      return "Menunggu Bayar";
    case "paid":
      return "Lunas";
    case "failed":
      return "Gagal";
    case "expired":
      return "Kedaluwarsa";
    case "refunded":
      return "Dikembalikan";
    default:
      return status ?? "Belum Dibayar";
  }
}

/** Label ramah untuk status pemenuhan pesanan (bus/hotel). */
export function fulfillmentStatusLabel(
  status: string | null | undefined,
): string {
  switch (status) {
    case "menunggu_konfirmasi":
      return "Pembayaran diterima, menunggu konfirmasi mitra";
    case "terkonfirmasi":
      return "Terkonfirmasi";
    case "gagal":
      return "Gagal, refund diproses";
    case "dibatalkan":
      return "Dibatalkan";
    case "selesai":
      return "Selesai";
    default:
      return status ?? "-";
  }
}

/** Label singkat badge untuk status pemenuhan. */
export function fulfillmentBadgeLabel(
  status: string | null | undefined,
): string {
  switch (status) {
    case "menunggu_konfirmasi":
      return "Menunggu Mitra";
    case "terkonfirmasi":
      return "Terkonfirmasi";
    case "gagal":
      return "Gagal";
    case "dibatalkan":
      return "Dibatalkan";
    case "selesai":
      return "Selesai";
    default:
      return status ?? "-";
  }
}

export function refundStatusLabel(
  status: string | null | undefined,
): string | null {
  switch (status) {
    case "diajukan":
      return "Refund Diajukan";
    case "diproses":
      return "Refund Diproses";
    case "selesai":
      return "Refund Selesai";
    case "manual":
      return "Refund Manual";
    default:
      return null;
  }
}

/** Nominal yang harus dibayar (harga setelah diskon dari server). */
export function jumlahBayar(booking: {
  final_price: number;
  total_price: number;
}): number {
  return booking.final_price > 0 ? booking.final_price : booking.total_price;
}

/** true bila batas waktu pembayaran sudah lewat. */
export function paymentKedaluwarsa(
  expiresAt: string | null | undefined,
): boolean {
  if (!expiresAt) return false;
  const time = new Date(expiresAt).getTime();
  return Number.isFinite(time) && time <= Date.now();
}

export function tipeLabel(type: string): string {
  switch (type) {
    case "bus":
      return "Tiket Bus";
    case "hotel":
      return "Kamar Hotel";
    case "tour":
      return "Paket Tour";
    default:
      return type;
  }
}

export function roleIsAdmin(role: string | null | undefined): boolean {
  return role === "admin";
}

export function roleLabel(role: string | null | undefined): string {
  return role === "admin" ? "Admin" : "Pengguna";
}

export function discountStatus(discount: {
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
}): DiscountStatus {
  if (!discount.is_active) return "nonaktif";
  const now = Date.now();
  if (discount.start_date && new Date(discount.start_date).getTime() > now) {
    return "dijadwalkan";
  }
  if (discount.end_date && new Date(discount.end_date).getTime() < now) {
    return "berakhir";
  }
  return "aktif";
}
