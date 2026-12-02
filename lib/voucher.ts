import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { CONTACT, SITE_NAME } from "@/lib/site-config";
import { bookingCode } from "@/lib/fulfillment";
import type {
  Booking,
  BusBookingDetails,
  Database,
  HotelBookingDetails,
  TourBookingDetails,
} from "@/types";
import {
  formatJadwalJemput,
  formatJamJemput,
  formatRupiah,
  formatTanggal,
  jumlahBayar,
  tipeLabel,
} from "@/lib/utils";

type AdminClient = SupabaseClient<Database>;

const GREEN = rgb(0.078, 0.325, 0.176); // #14532d
const GREEN_LIGHT = rgb(0.941, 0.992, 0.957); // #f0fdf4
const SLATE = rgb(0.2, 0.25, 0.33);
const MUTED = rgb(0.42, 0.45, 0.5);

const BUCKET = "vouchers";

function detailLines(booking: Booking): string[] {
  const lines: string[] = [];
  if (booking.type === "bus") {
    const d = booking.details as BusBookingDetails | null;
    if (d) {
      lines.push(`Rute: ${d.origin} → ${d.destination}`);
      if (d.seats?.length) lines.push(`Kursi: ${d.seats.join(", ")}`);
      if (d.passengers?.length) {
        lines.push(
          `Penumpang: ${d.passengers.map((p) => p.name).join(", ")}`,
        );
      }
      const naik = d.boarding_terminal;
      if (naik?.name) {
        lines.push(
          `Naik: ${[naik.name, naik.address].filter(Boolean).join(" — ")}`,
        );
      }
      if (d.boarding_note) lines.push(`Catatan naik: ${d.boarding_note}`);
      const turun = d.dropoff_terminal;
      if (turun?.name) {
        lines.push(
          `Turun: ${[turun.name, turun.address].filter(Boolean).join(" — ")}`,
        );
      }
      if (d.dropoff_note) lines.push(`Catatan turun: ${d.dropoff_note}`);
    }
  } else if (booking.type === "hotel") {
    const d = booking.details as HotelBookingDetails | null;
    if (d) {
      lines.push(`Hotel: ${d.hotel_name}`);
      lines.push(`Kamar: ${d.room_name} × ${d.room_count}`);
      lines.push(`Tamu: ${d.guest_count} · ${d.nights} malam`);
    }
    if (booking.start_date && booking.end_date) {
      lines.push(
        `Menginap: ${formatTanggal(booking.start_date)} – ${formatTanggal(booking.end_date)}`,
      );
    }
  } else {
    const d = booking.details as TourBookingDetails | null;
    if (d) {
      lines.push(`Destinasi: ${d.destination}`);
      lines.push(`Peserta: ${d.participants}`);
    }
    const kota = booking.pickup_city?.trim();
    const alamat = booking.pickup_address?.trim();
    if (kota || alamat) {
      lines.push(`Penjemputan: ${[alamat, kota].filter(Boolean).join(" — ")}`);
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
  return lines;
}

/**
 * Buat PDF voucher: nama pelanggan, kode booking, detail bus/hotel,
 * tanggal, jumlah, kode konfirmasi mitra, dan QR berisi kode booking.
 */
export async function generateVoucherPdf(
  booking: Booking,
  customerName: string,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Voucher ${bookingCode(booking)}`);
  const page = pdf.addPage([595.28, 419.53]); // A5 landscape
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { width, height } = page.getSize();

  // Header hijau tua
  page.drawRectangle({
    x: 0,
    y: height - 64,
    width,
    height: 64,
    color: GREEN,
  });
  page.drawText("VOUCHER / E-TIKET", {
    x: 32,
    y: height - 34,
    size: 18,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(SITE_NAME, {
    x: 32,
    y: height - 52,
    size: 10,
    font,
    color: rgb(0.73, 0.97, 0.82),
  });

  let y = height - 92;
  const left = 32;

  page.drawText("Kode Booking", { x: left, y, size: 9, font, color: MUTED });
  y -= 16;
  page.drawText(bookingCode(booking), {
    x: left,
    y,
    size: 16,
    font: bold,
    color: GREEN,
  });

  y -= 26;
  page.drawText("Nama Pemesan", { x: left, y, size: 9, font, color: MUTED });
  page.drawText(customerName || "-", {
    x: left + 110,
    y,
    size: 11,
    font: bold,
    color: SLATE,
  });

  y -= 18;
  page.drawText("Layanan", { x: left, y, size: 9, font, color: MUTED });
  page.drawText(`${tipeLabel(booking.type)} — ${booking.item_name ?? "-"}`, {
    x: left + 110,
    y,
    size: 11,
    font,
    color: SLATE,
  });

  if (booking.partner_name) {
    y -= 18;
    page.drawText("Mitra", { x: left, y, size: 9, font, color: MUTED });
    page.drawText(booking.partner_name, {
      x: left + 110,
      y,
      size: 11,
      font,
      color: SLATE,
    });
  }
  if (booking.partner_booking_code) {
    y -= 18;
    page.drawText("Kode Mitra", { x: left, y, size: 9, font, color: MUTED });
    page.drawText(booking.partner_booking_code, {
      x: left + 110,
      y,
      size: 11,
      font: bold,
      color: SLATE,
    });
  }

  y -= 24;
  for (const line of detailLines(booking)) {
    page.drawText(`• ${line}`, { x: left, y, size: 10, font, color: SLATE });
    y -= 15;
  }

  // QR berisi kode booking
  try {
    const qrDataUrl = await QRCode.toDataURL(bookingCode(booking), {
      margin: 1,
      width: 180,
    });
    const qrImage = await pdf.embedPng(qrDataUrl);
    const qrSize = 110;
    page.drawImage(qrImage, {
      x: width - qrSize - 32,
      y: height - 92 - qrSize,
      width: qrSize,
      height: qrSize,
    });
    page.drawText("Tunjukkan QR ini saat check-in", {
      x: width - qrSize - 32 - 6,
      y: height - 92 - qrSize - 16,
      size: 8,
      font,
      color: MUTED,
    });
  } catch (err) {
    console.warn("[voucher] gagal membuat QR.");
    void err;
  }

  // Footer
  page.drawRectangle({ x: 0, y: 0, width, height: 40, color: GREEN_LIGHT });
  page.drawText(
    `Diterbitkan oleh ${SITE_NAME} · ${CONTACT.email} · ${CONTACT.phone}`,
    { x: left, y: 22, size: 8, font, color: SLATE },
  );
  page.drawText(
    "Simpan voucher ini. Jadwal & harga dikonfirmasi mitra.",
    { x: left, y: 10, size: 8, font, color: MUTED },
  );

  return pdf.save();
}

export interface StoredVoucher {
  file_path: string;
  file_name: string;
}

/** Unggah voucher (PDF/gambar) ke bucket privat `vouchers` + simpan metadata. */
export async function storeVoucher(
  admin: AdminClient,
  booking: Booking,
  bytes: Uint8Array,
  fileName: string,
  contentType: string,
  createdBy: string | null,
  voucherCode?: string | null,
): Promise<{ ok: true; voucher: StoredVoucher } | { ok: false; error: string }> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${booking.id}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType, upsert: false });
  if (uploadError) {
    return { ok: false, error: `Gagal mengunggah voucher: ${uploadError.message}` };
  }

  const { error: insertError } = await admin.from("booking_vouchers").insert({
    booking_id: booking.id,
    file_path: path,
    file_name: fileName,
    voucher_code: voucherCode ?? bookingCode(booking),
    created_by: createdBy,
  });
  if (insertError) {
    await admin.storage.from(BUCKET).remove([path]).catch(() => undefined);
    return { ok: false, error: `Gagal menyimpan metadata voucher: ${insertError.message}` };
  }

  return { ok: true, voucher: { file_path: path, file_name: fileName } };
}

/** Generate + simpan voucher PDF otomatis untuk satu booking. */
export async function generateAndStoreVoucher(
  admin: AdminClient,
  booking: Booking,
  customerName: string,
  createdBy: string | null,
): Promise<{ ok: true; voucher: StoredVoucher } | { ok: false; error: string }> {
  try {
    const bytes = await generateVoucherPdf(booking, customerName);
    const fileName = `voucher-${bookingCode(booking)}.pdf`;
    return storeVoucher(
      admin,
      booking,
      bytes,
      fileName,
      "application/pdf",
      createdBy,
      booking.partner_booking_code ?? null,
    );
  } catch (err) {
    return {
      ok: false,
      error: `Gagal membuat voucher: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/** Signed URL pendek untuk pelanggan mengunduh voucher (dibuat di server). */
export async function createVoucherSignedUrl(
  admin: AdminClient,
  filePath: string,
  expiresInSeconds = 300,
): Promise<string | null> {
  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(filePath, expiresInSeconds);
  if (error || !data?.signedUrl) {
    console.error("[voucher] gagal membuat signed URL:", error?.message);
    return null;
  }
  return data.signedUrl;
}
