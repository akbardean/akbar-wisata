# KEAMANAN — Akbar Wisata

Dokumen ini memetakan kontrol keamanan aplikasi ke **OWASP Top 10 (2021)** dan
**OWASP ASVS 4.0 Level 1** (sebagian Level 2). Status: **Terpenuhi**,
**Sebagian**, atau **Belum**. Bukti berupa file/konfigurasi di repository ini.
Rahasia (.env.local, kunci Supabase/Midtrans/OTP/CRON) tidak pernah dicetak.

## 1. Pemetaan OWASP Top 10 (2021)

| # | Kategori | Status | Kontrol & file bukti |
|---|----------|--------|----------------------|
| A01 | Broken Access Control | Terpenuhi | `proxy.ts` (proteksi rute + redirect internal), `lib/admin/require-admin.ts`, `lib/admin/action-context.ts` (cek admin ulang), `lib/actions/*` (cek `user_id`/`is_admin()`), `lib/actions/admin/bookings.ts`, `app/api/voucher/[bookingId]/route.ts` (IDOR booking), `lib/utils.ts` (`safeInternalPath`), `supabase/migrations/0023_security_hardening.sql` (RLS semua tabel + audit perubahan role). |
| A02 | Cryptographic Failures | Terpenuhi | `import "server-only"` pada `lib/supabase/{server,admin,public,instrumented-fetch}.ts`, `lib/midtrans.ts`, `lib/otp/*`, `lib/payment/sync.ts`, `lib/voucher.ts`, `lib/email.ts`, `lib/server/revenue-export.ts`. OTP HMAC-SHA256 + `timingSafeEqual` (`lib/otp/otp.ts`). Cookie `httpOnly/secure/sameSite=lax` (`lib/security/cookies.ts`, `proxy.ts`). Bucket voucher privat + signed URL 300 detik (`supabase/migrations/0011_fulfillment_vouchers.sql`, `lib/voucher.ts`). |
| A03 | Injection | Terpenuhi | Zod pada semua input server (`lib/validations/*`), RPC `SECURITY DEFINER` tanpa SQL dinamis (migrasi 0006/0007/0021/0022), sanitasi filter PostgREST `safePostgrestValue` (`lib/security/input.ts`, `lib/actions/admin/terminals.ts`), escape output React (tanpa `dangerouslySetInnerHTML`), sanitasi formula XLSX/CSV (`lib/server/revenue-export.ts`). |
| A04 | Insecure Design | Sebagian | Rate limit database `security_rate_limit` (`lib/security/rate-limit.ts`, migrasi 0023) dipakai login, daftar, `/api/payment/create`, pencarian admin. OTP: cooldown 60 dtk, TTL 5 mnt, 5 percobaan (`lib/actions/phone-verification.ts`). Validasi harga/stok/status di server (`create_booking_secure`, `lib/actions/admin/inventory.ts`, `app/api/payment/create/route.ts`). **Belum:** WAF/anti-bot di edge hosting (lihat bagian hosting). |
| A05 | Security Misconfiguration | Terpenuhi | Header keamanan + CSP di `next.config.ts` (Midtrans Snap, Google OAuth, font, gambar Supabase diizinkan), `poweredByHeader: false`, `productionBrowserSourceMaps: false`, pesan error generik (`lib/admin/log.ts`, `lib/payment/sync.ts`, `lib/voucher.ts`). |
| A06 | Vulnerable Components | Sebagian | `npm audit` dijalankan; hasilnya tercantum di bawah. Next.js **16.4.6** = versi terbaru yang tersedia pada `npm view next version` saat audit. Dependensi baru: `exceljs@^4.4.0`. |
| A07 | Authentication Failures | Terpenuhi | Password min 10 + denylist umum (`lib/validations/auth.ts`; login lama tetap min 6 agar tidak mengunci akun), rate limit login (`lib/actions/auth.ts`), logout via `signOut`, OTP hashed/expired/attempt-limited, cookie aman. **Catatan:** 2FA/TOTP belum diimplementasikan (lihat ASVS V2). |
| A08 | Integrity Failures | Terpenuhi | Signature Midtrans SHA512 dengan `timingSafeEqual` + cocok `gross_amount` (`lib/midtrans.ts`, `app/api/payment/notification/route.ts`, `lib/payment/sync.ts`), cron `Authorization: Bearer $CRON_SECRET` dengan perbandingan timing-safe (`app/api/cron/expire-bookings/route.ts`), `package-lock.json` dikunci, trigger audit refund (migrasi 0023). Snap.js dari CDN tanpa SRI: hash publik tidak stabil, dicatat sebagai risiko hosting. |
| A09 | Logging & Monitoring | Terpenuhi | Tabel `security_events` + RPC audit (migrasi 0023), penulisan tanpa OTP/token/nomor penuh (`lib/security/audit.ts`), tampilan hanya admin `/admin/keamanan`, trigger perubahan role & refund, pencatatan login gagal/OTP gagal/aksi admin/ketidaksesuaian pembayaran. |
| A10 | SSRF | Terpenuhi | Tidak ada `fetch()` ke URL dari input pengguna. `next/image` dibatasi `images.remotePatterns` (`next.config.ts`: Unsplash + `**.supabase.co`). Semua panggilan Midtrans memakai URL konstan (`lib/midtrans.ts`). |

> Catatan A06: `npm audit --omit=dev` awalnya melaporkan 3 temuan (1 high
> `follow-redirects`, 2 moderate `uuid` via `exceljs`). `npm audit fix --omit=dev`
> berhasil memperbaiki `follow-redirects`. **Sisa 2 moderate** pada `uuid`
> (transitif dari `exceljs`) tidak diperbaiki karena `npm audit fix --force`
> akan menurunkan `exceljs` ke v3.4.0 (breaking change) dan merusak ekspor XLSX.
> Pembaruan dapat dilakukan setelah `exceljs` merilis versi dengan `uuid >= 11.1.1`.
> Commit lockfile yang sudah diperbarui dan jalankan audit berkala.

## 2. Checklist ASVS 4.0 (Level 1, sebagian Level 2)

| Bab | Kontrol | Status | Bukti |
|-----|---------|--------|-------|
| V1 | Arsitektur & Design: RLS semua tabel, trust boundary server/client | Terpenuhi | `supabase/migrations/0023_security_hardening.sql`, `lib/security/*` |
| V2 | Autentikasi: password, login, OTP, logout, session cookie | Terpenuhi | `lib/validations/auth.ts`, `lib/actions/auth.ts`, `lib/actions/phone-verification.ts`, `lib/security/cookies.ts`. **2FA: Belum** |
| V3 | Manajemen Sesi: httpOnly/secure/sameSite, verifikasi JWT | Terpenuhi | `proxy.ts`, `lib/supabase/server.ts`, `lib/auth.ts` |
| V4 | Access Control: cek server + ownership + admin | Terpenuhi | `lib/admin/action-context.ts`, `app/api/voucher/[bookingId]/route.ts`, RLS migrasi 0011/0023 |
| V5 | Validasi Input & Output: zod, sanitasi `.or()`, React escape | Terpenuhi | `lib/validations/*`, `lib/security/input.ts`, `lib/server/revenue-export.ts` |
| V6 | Kriptografi: HMAC OTP,ignature webhook, timing-safe compare | Terpenuhi | `lib/otp/otp.ts`, `lib/midtrans.ts`, `lib/security/rate-limit.ts` |
| V7 | Data Integrity: webhook terverifikasi, gross_amount cocok, cron secret | Terpenuhi | `app/api/payment/notification/route.ts`, `lib/payment/sync.ts`, `app/api/cron/expire-bookings/route.ts` |
| V8 | Error Handling & Logging: pesan generik, audit tanpa rahasia | Terpenuhi | `lib/admin/log.ts`, `lib/security/audit.ts`, `/admin/keamanan` |
| V9 | Data Storage: bucket privat, signed URL pendek, RLS | Terpenuhi | `supabase/migrations/0011_fulfillment_vouchers.sql`, `lib/voucher.ts` |
| V10 | Komunikasi: HTTPS/TLS (hosting), HSTS di header | Sebagian | `next.config.ts`; TLS terminal di platform hosting |
| V11 | HTTP Headers: CSP, X-Frame, nosniff, referrer, permissions | Terpenuhi | `next.config.ts` |
| V12 | Platform & Build: source map mati, dependency audit, lockfile | Sebagian | `next.config.ts`, `package-lock.json`, `npm audit` |
| V13 | Monitoring & Audit: security_events, admin page, trigger role/refund | Terpenuhi | migrasi 0023, `app/admin/keamanan/page.tsx` |
| V14 | Configurasi: Tidak ada secret di client, server-only, whitelist image | Terpenuhi | `lib/supabase/client.ts` (hanya public key), `import "server-only"`, `next.config.ts` |

## 3. Ringkasan CIA Triad

- **Confidentiality** — RLS + GRANT minimal, cookie httpOnly/secure, OTP HMAC,
  bucket voucher privat dengan URL 5 menit, `server-only` pada modul rahasia,
  `security_events` tanpa data sensitif.
- **Integrity** — Signature Midtrans + `timingSafeEqual`, pemeriksaan
  `gross_amount`, cron secret, trigger audit perubahan role/refund, transaksi
  idempoten (`onConflict: order_id`), XLSX/CSV tidak mengeksekusi rumus.
- **Availability** — Rate limit mencegah abuse, validasi ukuran input,
  ekspor dibatasi 50.000 baris, cron pembersih booking kedaluwarsa melepas
  stok, index pada tabel transaksi/audit.

## 4. Fungsi NIST CSF yang berlaku

- **Identify** — inventaris aset & dependensi (`package.json`, `npm audit`),
  pemetaan risiko OWASP/ASVS (dokumen ini), `scripts/security-check.mjs`.
- **Protect** — autentikasi, otorisasi, enkripsi/transport, header CSP,
  validasi input, rate limit, kontrol akses database.
- **Detect** — `security_events`, trigger role/refund, log login/OTP gagal,
  halaman `/admin/keamanan`.
- **Respond** — prosedur insiden di bawah; pencabutan sesi & rotasi kunci.
- **Recover** — backup database/Storage dari hosting, rebuild dari lockfile,
  verifikasi ulang webhook & stok setelah insiden.

## 5. Kontrol yang DISEDIAKAN HOSTING (bukan kode)

 Berikut **bukan** bagian dari source code dan harus diaktifkan di dashboard
 platform (mis. Vercel/Supabase):

| Kontrol | Cara mengaktifkan | Catatan |
|---------|-------------------|---------|
| HTTPS/TLS + HSTS | Aktifkan "Force HTTPS" di platform; HSTS sudah dikirim aplikasi, hanya efektif di HTTPS | Perpanjang sertifikat otomatis |
| WAF | Aktifkan Vercel Firewall / aturan WAF platform; blokir negara/ASN mencurigakan | Melengkapi rate limit aplikasi |
| DDoS protection | Aktifkan proteksi DDoS bawaan CDN/platform | Tidak ada kode aplikasi |
| Backup database | Supabase → Project Settings → Database → Backups (PITR untuk production) | Uji restore berkala |
| Backup Storage | Aktifkan bucket versioning/replication untuk `vouchers` & `avatars` | Voucher privat |
| Secret management | Simpan env di dashboard platform, jangan commit `.env.local` | Rotasi kunci admin/Midtrans/OTP/CRON |
| Log retention | Aktifkan log platform minimal 30 hari | `security_events` disimpan di DB |

## 6. Rencana Respons Insiden (singkat)

1. **Deteksi** — cek `/admin/keamanan` dan log platform; catat `event_type`,
   waktu, dan target (tanpa menyalin rahasia).
2. **Isolasi** — nonaktifkan akun/admin terdampak, rotasi kunci yang bocor,
   matikan endpoint yang diserang lewat WAF/platform.
3. **Analisis** — korelasikan `security_events` dengan `admin_logs`, `payments`,
   dan notifikasi Midtrans. Jangan pernah menaruh OTP/token di tiket.
4. **Pemulihan** — cabut sesi (`signOut` global/admin), perbaiki data
   (stok/pembayaran), restore backup bila diperlukan, deploy ulang dari
   lockfile yang bersih.
5. **Tindak lanjut** — perbarui aturan WAF/rate limit, tambah tes regresi,
   dan arsipkan laporan insiden (anonymized).

## 7. Cara menjalankan pengecekan

```bash
npm run security:check
```

Skrip `scripts/security-check.mjs` hanya memeriksa struktur/konfigurasi dan
**tidak pernah mencetak nilai environment**.
