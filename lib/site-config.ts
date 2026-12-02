/**
 * Konfigurasi terpusat situs: identitas, kontak resmi, tautan legal,
 * dan aturan bisnis yang dipakai UI maupun pesan email.
 * Ubah nilai di sini (bukan hardcode di komponen).
 */

export const SITE_NAME = "Akbar Wisata";
export const SITE_TAGLINE = "Jelajahi Indonesia, Ciptakan Kenangan";
export const SITE_DESCRIPTION =
  "Akbar Wisata menyediakan pemesanan tiket bus, kamar hotel, dan paket tour wisata dengan harga terbaik dan pelayanan terpercaya.";

/** URL publik aplikasi (dipakai link di email). */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return "http://localhost:3000";
}

export const CONTACT = {
  email: "cs@akbarwisata.id",
  phone: "+62 812-3456-7890",
  /** Nomor WhatsApp dalam format internasional tanpa tanda + (untuk wa.me). */
  whatsapp: "6281234567890",
  address: "Jl. Merdeka No. 123, Bandung, Jawa Barat 40111",
} as const;

/**
 * Versi dokumen legal yang disetujui saat checkout. Nilai ini harus sama
 * dengan `version` baris `syarat-ketentuan` pada tabel `legal_pages`
 * (lihat supabase/migrations/0017_terms_and_legal.sql).
 */
export const TERMS_VERSION = "2026-11-24";
export const TERMS_LEGAL_SLUG = "syarat-ketentuan";

export const LEGAL_LINKS = [
  { href: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
  { href: "/kebijakan-pembatalan", label: "Kebijakan Pembatalan" },
  { href: "/cara-pemesanan", label: "Cara Pemesanan" },
  { href: "/tentang-kami", label: "Tentang Kami" },
] as const;

export const BUSINESS_RULES = {
  /** Batas waktu konfirmasi mitra setelah pembayaran diterima. */
  konfirmasiMaksimalJam: 24,
  /** Estimasi pemrosesan refund setelah disetujui (hari kerja). */
  estimasiRefundHariKerja: 7,
  /** Batas pengajuan pembatalan mandiri oleh pelanggan. */
  pembatalanSyarat:
    "Pembatalan mandiri hanya dapat diajukan selama pesanan belum dikonfirmasi mitra.",
} as const;
