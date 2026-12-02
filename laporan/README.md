# README — Laporan PjBL Akbar Wisata

Dokumen ini menjelaskan hasil pembuatan laporan dan daftar hal yang masih perlu dilengkapi oleh penulis.

## Lokasi file

- **Laporan utama**: `laporan/Laporan-PjBL-Akbar-Wisata.docx`
- **Skrip generator**: `laporan/build_report.py` (jalankan dari folder `laporan/`: `python build_report.py`)
- **Pustaka helper**: `laporan/_lib.py`
- **Sumber diagram Mermaid**: `laporan/diagram/*.mmd`
- **Gambar hasil render diagram**: `laporan/assets/*.png`
- **Placeholder screenshot**: `laporan/assets/screenshots/` (buat/isi sesuai daftar di bawah)

## Cara memperbarui daftar isi/daftar tabel/daftar gambar

Dokumen menggunakan field TOC Word (`TOC`) dan caption otomatis (`SEQ Tabel` / `SEQ Gambar`).

1. Buka `Laporan-PjBL-Akbar-Wisata.docx` di Microsoft Word / LibreOffice Writer.
2. Saat diminta memperbarui field, pilih **Yes/Update all fields**.
3. Jika daftar belum terisi penuh: pilih seluruh dokumen (`Ctrl+A`) lalu tekan `F9` (Word) atau perbarui indeks/field.
4. Pastikan tidak ada teks `Error! Bookmark not defined`. Hasil pemeriksaan otomatis saat pembuatan: **tidak ditemukan error bookmark**.

## Placeholder yang harus diisi

Cari tanda `[` dan `]` di dokumen Word. Placeholder utama:

| Lokasi | Placeholder | Isi yang diperlukan |
|---|---|---|
| Sampul | `[NAMA LENGKAP]`, `[NIS]`, `[NAMA PEMBIMBING]` | Identitas penyusun dan pembimbing |
| Kata Pengantar | `Malang, [tanggal bulan tahun]` | Tanggal penyelesaian laporan |
| Kata Pengantar | `[NAMA LENGKAP]` | Nama penulis di penutup |
| Bab 3.2 | `[konfirmasi alat yang benar-benar digunakan...]` | Alat desain/wireframe yang benar-benar dipakai (Figma/Canva/draw.io/dll.) |
| Bab 3.3 C | Spesifikasi laptop | Merek/model, prosesor, RAM, penyimpanan, OS |
| Bab 3.4 / Tabel 1 | `[tanggal]` | Rentang waktu tiap tahapan proyek |
| Bab 5.2 / Tabel 5 | `[isi setelah uji]`, `[Belum diuji]` | Hasil aktual pengujian fungsional |
| Daftar Rujukan | `[Diakses: tanggal akses perlu diisi]` | Tanggal akses setiap sumber web |
| Profil Penulis | Semua bidang `[ ... ]` | Data pribadi penulis yang sebenarnya |
| Lampiran 4 | Placeholder foto kegiatan | Foto dokumentasi kegiatan |

## Gambar/screenshot yang harus disediakan

### Logo

- `laporan/assets/logo-smkn4.png` — saat ini **placeholder**. Ganti dengan logo resmi SMK Negeri 4 Kota Malang.

### Wireframe

- `laporan/assets/wireframe.png` (atau perbarui dokumen) — saat ini **placeholder**. Ekspor wireframe asli dari alat desain yang dipakai.

### Screenshot halaman (simpan di `laporan/assets/screenshots/`)

Ambil screenshot dari aplikasi yang berjalan. Usahakan tanpa data pribadi/rahasia.

| Nama file | Halaman |
|---|---|
| `beranda.png` | Halaman Beranda (`/`) |
| `bus.png` | Daftar Bus (`/bus`) |
| `detail-bus.png` | Detail Bus (`/bus/[id]`) |
| `hotel.png` | Daftar Hotel (`/hotel`) |
| `tour.png` | Daftar Paket Tour (`/tour`) |
| `form-pemesanan.png` | Form Pemesanan (bus/hotel/tour) |
| `verifikasi-telepon.png` | Verifikasi Telepon (`/verifikasi-telepon`) |
| `pembayaran.png` | Halaman Pembayaran (`/pembayaran/[bookingId]`) |
| `riwayat.png` | Riwayat Pesanan (`/riwayat`) |
| `profil.png` | Profil Pengguna (`/profile`) |
| `bantuan.png` | Pusat Bantuan (`/cs`) |
| `admin-dashboard.png` | Dashboard Admin (`/admin`) |

Opsional (berguna): `detail-hotel.png`, `detail-tour.png`, `pembayaran-selesai.png`, `admin-pesanan.png`, `admin-pendapatan.png`, `admin-keamanan.png`.

## Diagram

Sumber Mermaid ada di `laporan/diagram/`:

- `use-case.mmd`
- `activity-login.mmd`
- `activity-pemesanan.mmd`
- `activity-admin.mmd`
- `erd.mmd`

PNG hasil render ada di `laporan/assets/`. Jika perlu merender ulang:

```bash
npm install --no-save @mermaid-js/mermaid-cli
npx mmdc -i laporan/diagram/use-case.mmd -o laporan/assets/use-case.png --size 2400 -s 2 -b white -p laporan/diagram/puppeteer-config.json
```

Ulangi untuk file diagram lain. Jika `mmdc` gagal karena browser/Puppeteer:

1. Buka https://mermaid.live
2. Tempel isi file `.mmd`
3. Ekspor sebagai PNG/SVG
4. Simpan ke `laporan/assets/` dengan nama yang sama.

Catatan: diagram use case dirender sebagai representasi flowchart Mermaid karena parser `usecaseDiagram`/`usecase-beta` pada mermaid-cli lokal tidak stabil untuk sintaks tersebut; sumber `.mmd` dapat disesuaikan.

## Bagian yang perlu dicek/konfirmasi penulis

1. **Identitas pribadi & pembimbing** — tidak diisi otomatis (placeholder).
2. **Tanggal jadwal proyek (Tabel 1)** — tidak diambil dari riwayat nyata; isi sesuai pelaksanaan sebenarnya.
3. **Alat desain/wireframe** — repo tidak berisi file Figma/Canva/draw.io; konfirmasi alat yang benar-benar dipakai.
4. **Spesifikasi perangkat keras** — tidak diasumsikan.
5. **Screenshot** — tidak dibuat otomatis (kecuali placeholder). Ambil dari aplikasi berjalan.
6. **Hasil pengujian Tabel 5** — diisi `[isi setelah uji]` karena pengujian fungsional end-to-end belum dijalankan dalam pembuatan dokumen ini.
7. **Daftar rujukan** — URL sumber resmi valid secara umum, tetapi tanggal akses harus diisi dan diverifikasi sebelum cetak.

## Catatan faktual/keterbatasan yang ditemukan dari kode

Temuan ini sengaja ditulis jujur agar laporan tidak melebih-lebihkan:

- **Pembayaran Midtrans**: mode *sandbox* (default `MIDTRANS_IS_PRODUCTION` bukan `"true"`).
- **OTP**: default provider `console`; pada produksi provider console menolak mengirim (harus fonnte/twilio). TTL 5 menit, cooldown 60 detik, maksimal 5 percobaan, batas permintaan 5/jam (sesuai `lib/actions/phone-verification.ts`).
- **Peran**: hanya `user` dan `admin` (CHECK `profiles.role IN ('user','admin')`).
- **Jam jemput tour**: hanya `04:00`, `09:00`, `23:00` (divalidasi di Zod, RPC, trigger, dan CHECK DB).
- **Minimal peserta tour**: UI menampilkan minimal 2 peserta, tetapi validasi skema server saat ini menerima `quantity >= 1` dan RPC `create_booking_secure` juga menetapkan minimal 1. Ini dicatat di Bab 4.5 sebagai poin perbaikan.
- **Konfirmasi pesanan**: tour auto-terkonfirmasi saat pembayaran berhasil tersinkronisasi; bus/hotel menjadi `paid` menunggu konfirmasi pemenuhan admin. Admin tidak dapat mengonfirmasi/menyelesaikan pesanan yang belum dibayar.
- **Aksi lanjutan ada tapi UI belum terhubung penuh**: `confirmBooking`/fulfillment/voucher/inventory admin dan `requestBookingCancellation` ada di lapisan aksi/RPC, namun tidak semua memiliki tombol/UI pemanggil di komponen saat ini. Ini dicatat sebagai keterbatasan.
- **Tautan legal di `LEGAL_LINKS`**: mencakup `/kebijakan-privasi`, `/cara-pemesanan`, `/tentang-kami`, tetapi file halaman route tersebut tidak ditemukan; yang ada adalah `/syarat-ketentuan` dan `/kebijakan-pembatalan`.
- **Tidak ada test suite otomatis** (`*.test.*`/`*.spec.*` tidak ditemukan). Pemeriksaan yang ada: `npm run lint`, `npm run security:check`, `npx tsc --noEmit`, `npm run build`.
- **Dependensi audit**: `docs/KEAMANAN.md` mencatat 2 temuan moderate transitive (`uuid` via `exceljs`) yang belum diperbaiki karena perbaikan paksa menurunkan `exceljs` secara breaking.

## Pengecekan yang dilakukan

- `python laporan/build_report.py` — berhasil menghasilkan `laporan/Laporan-PjBL-Akbar-Wisata.docx`.
- Pemeriksaan ZIP XML docx: tidak ditemukan string `Error! Bookmark not defined` / `Error! Reference source not found`.
- Diagram Mermaid dirender ke PNG dengan `@mermaid-js/mermaid-cli`.
- Tidak ada pembacaan/penulisan `.env.local` atau nilai rahasia ke laporan.
- Tidak ada perubahan kode aplikasi; file yang dibuat berada di folder `laporan/`.
