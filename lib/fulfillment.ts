import type { Booking, BusBookingDetails, HotelBookingDetails, TourBookingDetails } from "@/types";
import {
  formatJadwalJemput,
  formatJamJemput,
  formatRupiah,
  formatTanggal,
  jumlahBayar,
  tipeLabel,
} from "@/lib/utils";

/** Kode yang ditunjukkan pelanggan/mitra (order Midtrans atau kode mitra). */
export function bookingCode(booking: Booking): string {
  return booking.partner_booking_code?.trim() || booking.order_id || booking.id;
}

/** Teks ringkasan siap kirim ke mitra (WhatsApp). */
export function formatMitraSummary(booking: Booking): string {
  const lines: string[] = [];
  lines.push(`Halo, mohon konfirmasi pesanan berikut untuk ${SITE_BRAND}:`);
  lines.push("");
  lines.push(`Kode booking: ${bookingCode(booking)}`);
  lines.push(`Tipe: ${tipeLabel(booking.type)}`);
  lines.push(`Layanan: ${booking.item_name ?? "-"}`);

  if (booking.type === "bus") {
    const d = booking.details as BusBookingDetails | null;
    if (booking.start_date) {
      lines.push(`Tanggal: ${formatTanggal(booking.start_date)}`);
    }
    if (d?.seats?.length) {
      lines.push(`Kursi: ${d.seats.join(", ")}`);
    }
    if (d?.passengers?.length) {
      lines.push(
        `Penumpang: ${d.passengers
          .map((p) => `${p.name} (${p.phone})`)
          .join("; ")}`,
      );
    }
  } else if (booking.type === "hotel") {
    const d = booking.details as HotelBookingDetails | null;
    if (booking.start_date) {
      lines.push(
        `Check-in: ${formatTanggal(booking.start_date)}${
          booking.end_date ? ` → Check-out: ${formatTanggal(booking.end_date)}` : ""
        }`,
      );
    }
    if (d) {
      lines.push(`Kamar: ${d.room_name} × ${d.room_count} (${d.nights} malam)`);
      lines.push(`Tamu: ${d.guest_count}`);
    }
  } else {
    const d = booking.details as TourBookingDetails | null;
    if (booking.start_date) {
      lines.push(`Tanggal: ${formatTanggal(booking.start_date)}`);
    }
    if (d) lines.push(`Peserta: ${d.participants}`);
    const kota = booking.pickup_city?.trim();
    const alamat = booking.pickup_address?.trim();
    if (kota || alamat) {
      lines.push(`Jemput: ${[alamat, kota].filter(Boolean).join(" — ")}`);
    }
    if (booking.pickup_time) {
      const jadwal = formatJadwalJemput(
        booking.start_date,
        booking.pickup_time,
      );
      lines.push(`Jemput: ${jadwal || formatJamJemput(booking.pickup_time)}`);
    }
  }

  lines.push(`Jumlah: ${booking.quantity}`);
  lines.push(`Total dibayar: ${formatRupiah(jumlahBayar(booking))}`);
  if (booking.paid_at) {
    lines.push(`Dibayar: ${formatTanggal(booking.paid_at)}`);
  }
  lines.push("");
  lines.push("Terima kasih.");

  return lines.join("\n");
}

const SITE_BRAND = "Akbar Wisata";

/** URL wa.me dengan pesan ter-encode. */
export function waMeLink(phone: string | null | undefined, message: string): string | null {
  const digits = (phone ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : `62${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/** Nomor WhatsApp pelanggan dari profil (format internasional). */
export function customerWhatsapp(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return null;
}
