# PRD Akbar Wisata - Catatan Pembuat Dokumen

## Lokasi File
- Dokumen PRD: `docs/PRD-Akbar-Wisata.docx`

## Referensi Format
- File referensi PRD (`docs/referensi-prd.txt`, `.pdf`, atau `.docx`) **tidak ditemukan** di folder `docs/` saat dokumen dibuat.
- Karena referensi tidak ada, PRD menggunakan struktur standar yang diminta pada instruksi pembuatan dokumen (bab 1-18), dengan gaya bahasa Indonesia formal, A4 margin 3 cm, font Calibri 11, heading bernomor, daftar isi field Word, header/footer, dan tabel ber-header hijau tua (#14532D) teks putih.

## Placeholder yang Harus Diisi
Isi placeholder berikut sebelum dokumen digunakan sebagai versi final:

| Placeholder | Lokasi/Bagian | Keterangan |
|---|---|---|
| `[Tanggal Dokumen]` | Informasi Dokumen, cover | Tanggal dokumen PRD disahkan/dibuat. |
| `[Nama Penulis]` | Informasi Dokumen | Nama penyusun dokumen. |
| `[Belum diukur]` | KPI/baseline (Bab 3) | Baseline metrik belum diukur dari lingkungan uji/produksi. |
| `[X] detik`, `[X%]`, `[<X%]` | KPI dan metrik (Bab 3, 16) | Target/metrik perlu disesuaikan dengan hasil pengujian nyata. |
| `[Dev/Ops]`, `[Pemilik Proyek/Ops]`, dll. | Risiko dan pertanyaan terbuka (Bab 14, 17) | Penanggung jawab aktual. |
| `[Tanggal]` | Pertanyaan terbuka (Bab 17) | Target tanggal keputusan. |

## Bagian yang Tidak Bisa Diverifikasi dari Kode
Bagian berikut dibuat berdasarkan batasan yang terlihat di kode/dokumen, tetapi **tidak dapat diverifikasi sepenuhnya** tanpa akses environment, deployment, atau data operasional:

1. **Status produksi Midtrans**: kode mendukung Midtrans Snap dan verifikasi signature, tetapi mode sandbox/production bergantung env (`MIDTRANS_IS_PRODUCTION`, kunci server/client). Dokumen menandai sebagai "Sebagian/Terbatas".
2. **OTP produksi**: kode mendukung provider console/fonnte/twilio; default console. Keberhasilan pengiriman OTP produksi tidak dapat diverifikasi tanpa kredensial/provider aktif.
3. **Konfigurasi Supabase/Google OAuth nyata**: ada callback, client, dan migrasi, tetapi keberhasilan koneksi bergantung `.env.local` dan konfigurasi dashboard Supabase/Google. Isi `.env.local` tidak dibaca.
4. **Deployment**: tidak ada bukti deployment production di kode; dokumen menandai belum di-deploy.
5. **Data katalog (bus/hotel/tour/terminal)**: dapat berupa data contoh/seed; keakuratan operasional tidak dapat diverifikasi dari kode saja.
6. **Kebijakan legal final**: tabel `legal_pages` memiliki seed konten, tetapi kesesuaian hukum/operasional final perlu review pemilik/operasional.
7. **Metrik performa/penggunaan**: tidak ada baseline pengukuran di repository; KPI diberi placeholder.
8. **E-tiket otomatis end-to-end**: ada voucher/fulfillment, tetapi otomasi penuh belum dapat dikonfirmasi sebagai fitur selesai.
9. **Rute legal tertentu**: `lib/site-config.ts` memuat tautan `/cara-pemesanan`, `/tentang-kami`, `/kebijakan-privasi`, tetapi rute halaman tersebut tidak ditemukan di `app/` saat analisis; hanya `/syarat-ketentuan` dan `/kebijakan-pembatalan` yang ditemukan.

## Catatan Akurasi
- PRD disusun dari inspeksi: `app/`, `components/`, `lib/`, `supabase/migrations/0001-0023`, `types/database.ts`, `package.json`, `README.md`, `docs/KEAMANAN.md`, dan `docs/FOTO-BUS.md`.
- Fitur yang belum ada ditandai "Belum" (2FA, versi bahasa Inggris). Fitur terbatas ditandai "Sebagian" (Midtrans bergantung env, OTP provider produksi bergantung konfigurasi).
- Tidak ada rahasia `.env.local` yang dibaca, dicetak, atau ditulis ke dokumen.
- Daftar Isi di DOCX adalah field Word; buka di Microsoft Word lalu pilih **Update Field** untuk memunculkan nomor halaman/daftar isi.
