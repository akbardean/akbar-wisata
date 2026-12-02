import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CONTACT, SITE_NAME, SITE_TAGLINE, siteUrl } from "@/lib/site-config";
import type {
  Booking,
  BusBookingDetails,
  Database,
  EmailTemplate,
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

const GREEN = "#14532d";
const GREEN_LIGHT = "#f0fdf4";

function escapeHtml(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function detailRingkas(booking: Booking): string {
  const lines: string[] = [];
  lines.push(`Pesanan: ${tipeLabel(booking.type)} — ${booking.item_name ?? "-"}`);
  if (booking.start_date) {
    lines.push(
      `Tanggal: ${formatTanggal(booking.start_date)}${
        booking.end_date ? ` – ${formatTanggal(booking.end_date)}` : ""
      }`,
    );
  }
  lines.push(`Jumlah: ${booking.quantity}`);
  lines.push(`Total: ${formatRupiah(jumlahBayar(booking))}`);
  if (booking.type === "bus") {
    const d = booking.details as BusBookingDetails | null;
    if (d?.seats?.length) lines.push(`Kursi: ${d.seats.join(", ")}`);
    if (d?.boarding_terminal?.name) {
      lines.push(
        `Naik: ${[d.boarding_terminal.name, d.boarding_terminal.address]
          .filter(Boolean)
          .join(" — ")}`,
      );
    }
    if (d?.boarding_note) lines.push(`Catatan naik: ${d.boarding_note}`);
    if (d?.dropoff_terminal?.name) {
      lines.push(
        `Turun: ${[d.dropoff_terminal.name, d.dropoff_terminal.address]
          .filter(Boolean)
          .join(" — ")}`,
      );
    }
    if (d?.dropoff_note) lines.push(`Catatan turun: ${d.dropoff_note}`);
  } else if (booking.type === "hotel") {
    const d = booking.details as HotelBookingDetails | null;
    if (d) lines.push(`${d.room_name} · ${d.nights} malam`);
  } else {
    const d = booking.details as TourBookingDetails | null;
    if (d) lines.push(`${d.participants} peserta`);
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
  if (booking.partner_booking_code) {
    lines.push(`Kode mitra: ${booking.partner_booking_code}`);
  }
  return lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("");
}

function layout(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#f8faf9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8faf9;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        <tr>
          <td style="background:${GREEN};padding:18px 24px;">
            <p style="margin:0;font-size:16px;font-weight:bold;color:#ffffff;">${SITE_NAME}</p>
            <p style="margin:4px 0 0;font-size:12px;color:#bbf7d0;">${escapeHtml(SITE_TAGLINE)}</p>
          </td>
        </tr>
        <tr><td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:18px;color:${GREEN};">${escapeHtml(title)}</h1>
          ${body}
        </td></tr>
        <tr>
          <td style="background:${GREEN_LIGHT};padding:16px 24px;font-size:12px;color:#334155;">
            Butuh bantuan? Hubungi CS kami:<br/>
            Email: ${escapeHtml(CONTACT.email)} · WhatsApp: ${escapeHtml(CONTACT.phone)}<br/>
            Alamat: ${escapeHtml(CONTACT.address)}
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function tombol(href: string, label: string): string {
  return `<p style="margin:20px 0;"><a href="${escapeHtml(href)}" style="background:${GREEN};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block;font-size:14px;font-weight:bold;">${escapeHtml(label)}</a></p>`;
}

function detailBox(booking: Booking): string {
  return `<ul style="margin:12px 0;padding-left:18px;font-size:13px;line-height:1.7;color:#334155;">${detailRingkas(booking)}</ul>`;
}

type BookingWithProfile = Booking & { profiles_full_name?: string | null };

function renderTemplate(
  template: EmailTemplate,
  booking: BookingWithProfile,
  extra?: { reason?: string | null },
): { subject: string; html: string } {
  const nama = booking.profiles_full_name ?? "Pelanggan";
  const riwayatUrl = `${siteUrl()}/riwayat`;

  switch (template) {
    case "pembayaran_diterima":
      return {
        subject: `Pembayaran Diterima — Pesanan ${booking.item_name ?? SITE_NAME}`,
        html: layout(
          "Pembayaran diterima",
          `<p>Halo ${escapeHtml(nama)},</p>
           <p>Pembayaran untuk pesanan Anda sudah kami terima. Pesanan kini <b>menunggu konfirmasi dari mitra</b> (PO/bus atau hotel) dengan batas waktu maksimal 1×24 jam. Anda akan menerima email berikutnya setelah mitra mengonfirmasi.</p>
           ${detailBox(booking)}
           <p style="font-size:13px;color:#64748b;">Lihat status pesanan di halaman Riwayat.</p>
           ${tombol(riwayatUrl, "Lihat Riwayat Pesanan")}`,
        ),
      };
    case "pesanan_terkonfirmasi":
      return {
        subject: `Pesanan Terkonfirmasi — ${booking.item_name ?? SITE_NAME}`,
        html: layout(
          "Pesanan terkonfirmasi",
          `<p>Halo ${escapeHtml(nama)},</p>
           <p>Kabar baik! Pesanan Anda telah <b>dikonfirmasi oleh mitra</b>. Voucher/e-tiket tersedia di halaman Riwayat — silakan unduh dan tunjukkan kepada petugas saat keberangkatan atau check-in.</p>
           ${detailBox(booking)}
           ${tombol(riwayatUrl, "Lihat & Unduh Voucher")}`,
        ),
      };
    case "pesanan_gagal":
      return {
        subject: `Pesanan Gagal — ${booking.item_name ?? SITE_NAME}`,
        html: layout(
          "Pesanan tidak dapat dipenuhi",
          `<p>Halo ${escapeHtml(nama)},</p>
           <p>Mohon maaf, pesanan Anda <b>tidak dapat dipenuhi</b> oleh mitra. Tim kami sedang memproses pengembalian dana (refund) sesuai metode pembayaran Anda.</p>
           ${extra?.reason ? `<p style="font-size:13px;color:#475569;">Alasan: ${escapeHtml(extra.reason)}</p>` : ""}
           ${detailBox(booking)}
           <p style="font-size:13px;color:#64748b;">Estimasi pemrosesan refund mengikuti kebijakan bank/e-wallet Anda. Informasi lebih lanjut: hubungi CS kami.</p>
           ${tombol(riwayatUrl, "Lihat Riwayat Pesanan")}`,
        ),
      };
    case "pesanan_dibatalkan":
    default:
      return {
        subject: `Pesanan Dibatalkan — ${booking.item_name ?? SITE_NAME}`,
        html: layout(
          "Pesanan dibatalkan",
          `<p>Halo ${escapeHtml(nama)},</p>
           <p>Pesanan Anda telah <b>dibatalkan</b>.${booking.payment_status === "paid" ? " Pengembalian dana (refund) akan diproses sesuai kebijakan pembatalan." : ""}</p>
           ${extra?.reason ? `<p style="font-size:13px;color:#475569;">Alasan: ${escapeHtml(extra.reason)}</p>` : ""}
           ${detailBox(booking)}
           ${tombol(riwayatUrl, "Lihat Riwayat Pesanan")}`,
        ),
      };
  }
}

export interface SendBookingEmailInput {
  booking: Booking & { profiles_full_name?: string | null };
  template: EmailTemplate;
  to: string;
  reason?: string | null;
}

export interface SendBookingEmailResult {
  status: "sent" | "failed" | "skipped";
  error?: string;
}

/**
 * Kirim email transaksional via Resend + catat ke email_logs.
 * Jangan pernah melempar error: webhook/action tetap lanjut.
 */
export async function sendBookingEmail(
  admin: AdminClient,
  input: SendBookingEmailInput,
): Promise<SendBookingEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const to = input.to.trim();

  let result: SendBookingEmailResult;

  if (!apiKey || !from || !to) {
    const reason = !apiKey
      ? "RESEND_API_KEY belum diisi"
      : !from
        ? "EMAIL_FROM belum diisi"
        : "email tujuan kosong";
    console.warn(`[email] dilewati (${input.template}): ${reason}`);
    result = { status: "skipped", error: reason };
  } else {
    try {
      const { subject, html } = renderTemplate(input.template, input.booking, {
        reason: input.reason,
      });
      const { Resend } = await import("resend");
      const resend = new Resend(apiKey);
      const { error } = await resend.emails.send({
        from,
        to: [to],
        subject,
        html,
      });
      if (error) {
        console.error(`[email] gagal (${input.template}):`, error.message);
        result = { status: "failed", error: error.message };
      } else {
        result = { status: "sent" };
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[email] gagal (${input.template}):`, message);
      result = { status: "failed", error: message };
    }
  }

  try {
    await admin.from("email_logs").insert({
      booking_id: input.booking.id,
      template: input.template,
      to_email: to || "(kosong)",
      status: result.status,
      error: result.error ?? null,
    });
  } catch (err) {
    console.error(
      "[email] gagal mencatat email_logs:",
      err instanceof Error ? err.message : err,
    );
  }

  return result;
}
