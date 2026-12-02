# Activity Diagram Akbar Wisata

Tanggal pembuatan: 2 Desember 2026

## File keluaran
- Diagram gabungan: `laporan/diagram/activity-akbar-wisata.drawio`
- Diagram per file: `laporan/diagram/activity/*.drawio`
- Generator: `scripts/generate-activity.mjs`
- Perintah regenerate: `npm run activity:generate`

## Cara membuka
1. Buka https://app.diagrams.net (draw.io).
2. Pilih **File > Open from > Device**.
3. Buka `laporan/diagram/activity-akbar-wisata.drawio` untuk semua diagram, atau file di `laporan/diagram/activity/` untuk satu diagram.
4. Gunakan tab halaman di bawah untuk berpindah diagram.

## Cara ekspor
- PNG: **File > Export as > PNG** (Scale 200%, centang Selection Only sesuai kebutuhan, Include a copy of my diagram opsional).
- SVG: **File > Export as > SVG**.
- PDF: **File > Export as > PDF**.
- CLI (jika terpasang): `drawio -x -f png -s 2 -o output.png input.drawio` atau `drawio -x -f svg -o output.svg input.drawio`.

## Tabel diagram

| No | Judul diagram | Aktor/Lane | Rute atau fitur terkait di aplikasi | Usulan caption |
|---:|---|---|---|---|
| 1 | Registrasi Akun | Guest, Sistem (Next.js), Database (Supabase) | `/register`, `components/auth/RegisterForm.tsx`, `lib/actions/auth.ts`, `lib/validations/auth.ts`, `lib/security/rate-limit.ts` | Gambar 4.1 Activity Diagram Registrasi Akun |
| 2 | Login (Email/Password dan Google OAuth) | Guest/User, Sistem (Next.js), Database (Supabase), Google OAuth | `/login`, `components/auth/LoginForm.tsx`, `components/auth/GoogleButton.tsx`, `lib/actions/auth.ts`, `app/(site)/auth/callback/route.ts`, `proxy.ts` | Gambar 4.2 Activity Diagram Login |
| 3 | Verifikasi Nomor Telepon dengan OTP | User, Sistem (Next.js), Database (Supabase), Provider OTP | `/verifikasi-telepon`, `components/auth/PhoneVerification.tsx`, `lib/actions/phone-verification.ts`, `lib/otp.ts` | Gambar 4.3 Activity Diagram Verifikasi Nomor Telepon dengan OTP |
| 4 | Menjelajah dan Mencari Layanan oleh Guest | Guest, Sistem (Next.js), Database (Supabase) | `/`, `/bus`, `/hotel`, `/tour`, `/bus/[id]`, `/hotel/[id]`, `/tour/[slug]`, `proxy.ts`, `lib/data/*` | Gambar 4.4 Activity Diagram Menjelajah dan Mencari Layanan oleh Guest |
| 5 | Pemesanan Tiket Bus | User, Sistem (Next.js), Database (Supabase) | `/booking/bus/[id]`, `components/booking/BusBookingForm.tsx`, `lib/actions/booking.ts`, `supabase/migrations/0020_phone_otp_verification.sql` | Gambar 4.5 Activity Diagram Pemesanan Tiket Bus |
| 6 | Pemesanan Kamar Hotel | User, Sistem (Next.js), Database (Supabase) | `/booking/hotel/[id]`, `components/booking/HotelBookingForm.tsx`, `lib/actions/booking.ts`, `supabase/migrations/0020_phone_otp_verification.sql` | Gambar 4.6 Activity Diagram Pemesanan Kamar Hotel |
| 7 | Pemesanan Paket Tour | User, Sistem (Next.js), Database (Supabase) | `/booking/tour/[id]`, `components/booking/TourBookingForm.tsx`, `lib/actions/booking.ts`, `lib/validations/booking.ts`, `supabase/migrations/0020_phone_otp_verification.sql` | Gambar 4.7 Activity Diagram Pemesanan Paket Tour |
| 8 | Pembayaran melalui Midtrans | User, Sistem (Next.js), Midtrans, Database (Supabase) | `/pembayaran/[bookingId]`, `/api/payment/create`, `/api/payment/status`, `/api/payment/notification`, `lib/payment/sync.ts`, `lib/midtrans.ts` | Gambar 4.8 Activity Diagram Pembayaran melalui Midtrans |
| 9 | Pembatalan Pesanan dan Refund oleh User | User, Sistem (Next.js), Database (Supabase) | `/riwayat`, `components/booking/BookingCard.tsx`, `lib/actions/booking.ts`, `supabase/migrations/0013_inventory.sql`, `supabase/migrations/0014_refunds.sql` | Gambar 4.9 Activity Diagram Pembatalan Pesanan dan Refund oleh User |
| 10 | Pemberian Ulasan | User, Sistem (Next.js), Database (Supabase) | `/riwayat`, `components/booking/ReviewButton.tsx`, `lib/actions/reviews.ts` | Gambar 4.10 Activity Diagram Pemberian Ulasan |
| 11 | Pengiriman Pesan CS dan Balasan Admin | User/Guest, Sistem (Next.js), Database (Supabase), Admin | `/cs`, `components/cs/CsForm.tsx`, `lib/actions/cs.ts`, `app/admin/pesan-cs`, `lib/actions/admin/cs-messages.ts` | Gambar 4.11 Activity Diagram Pengiriman Pesan CS dan Balasan Admin |
| 12 | Admin Memproses dan Mengonfirmasi Pesanan | Admin, Sistem (Next.js), Database (Supabase) | `/admin/pesanan`, `lib/actions/admin/fulfillment.ts`, `lib/actions/admin/bookings.ts`, `lib/payment/sync.ts` | Gambar 4.12 Activity Diagram Admin Memproses dan Mengonfirmasi Pesanan |
| 13 | Admin Mengelola Data Master | Admin, Sistem (Next.js), Database (Supabase) | `/admin/destinasi`, `/admin/hotel`, `/admin/tour`, `/admin/bus`, `/admin/terminal`, `lib/actions/admin/catalog.ts`, `lib/actions/admin/terminals.ts` | Gambar 4.13 Activity Diagram Admin Mengelola Data Master |
| 14 | Admin Mengelola Diskon dan Stok per Tanggal | Admin, Sistem (Next.js), Database (Supabase) | `/admin/diskon`, `lib/actions/admin/discounts.ts`, `lib/actions/admin/inventory.ts`, `supabase/migrations/0013_inventory.sql` | Gambar 4.14 Activity Diagram Admin Mengelola Diskon dan Stok per Tanggal |
| 15 | Admin Melihat Laporan Pendapatan dan Mengunduh XLSX | Admin, Sistem (Next.js), Database (Supabase) | `/admin/pendapatan`, `components/admin/RevenueReport.tsx`, `app/api/admin/revenue/report/route.ts`, `app/api/admin/revenue/transactions/route.ts`, `app/api/admin/revenue/export/route.ts`, `lib/server/revenue-export.ts` | Gambar 4.15 Activity Diagram Admin Melihat Laporan Pendapatan dan Mengunduh XLSX |
| 16 | Admin Mengelola Pengguna dan Role | Admin, Sistem (Next.js), Database (Supabase) | `/admin/pengguna`, `components/admin/UserRoleManager.tsx`, `lib/actions/admin/users.ts` | Gambar 4.16 Activity Diagram Admin Mengelola Pengguna dan Role |
| 17 | Halaman Home | Pengunjung, Sistem (Next.js), Database (Supabase) | `/`, `components/home/HeroSection.tsx`, `components/home/SearchTabs.tsx`, `components/home/PopularDestinations.tsx`, `components/home/TourPackageSection.tsx`, `lib/data/catalog.ts` | Gambar 4.17 Activity Diagram Halaman Home |
| 18 | Halaman Login | Pengunjung, Sistem (Next.js), Database (Supabase) | `/login`, `components/auth/LoginForm.tsx`, `components/auth/GoogleButton.tsx`, `lib/actions/auth.ts` | Gambar 4.18 Activity Diagram Halaman Login |
| 19 | Halaman Bus | Pengunjung, Sistem (Next.js), Database (Supabase) | `/bus`, `components/bus/BusListClient.tsx`, `lib/data/catalog.ts` | Gambar 4.19 Activity Diagram Halaman Bus |
| 20 | Halaman Hotel | Pengunjung, Sistem (Next.js), Database (Supabase) | `/hotel`, `components/hotel/HotelListClient.tsx`, `lib/data/catalog.ts` | Gambar 4.20 Activity Diagram Halaman Hotel |
| 21 | Halaman Pembayaran | User, Sistem (Next.js), Midtrans, Database (Supabase) | `/pembayaran/[bookingId]`, `components/payment/PayButton.tsx`, `app/api/payment/create/route.ts`, `app/api/payment/status/route.ts` | Gambar 4.21 Activity Diagram Halaman Pembayaran |
| 22 | Halaman Admin | Admin, Sistem (Next.js), Database (Supabase) | `/admin`, `app/admin/layout.tsx`, `app/admin/page.tsx`, `lib/admin/require-admin.ts` | Gambar 4.22 Activity Diagram Halaman Admin |
| 23 | Halaman Pemesanan | User, Sistem (Next.js), Database (Supabase) | `/booking/bus/[id]`, `/booking/hotel/[id]`, `/booking/tour/[id]`, `components/booking/*BookingForm.tsx`, `lib/actions/booking.ts` | Gambar 4.23 Activity Diagram Halaman Pemesanan |

## Narasi singkat

### 01. Registrasi Akun
Diagram ini menggambarkan proses pendaftaran akun baru pada Akbar Wisata. Pengguna mengisi formulir pendaftaran, lalu sistem memvalidasi input, membatasi percobaan pendaftaran, dan menormalkan nomor telepon Indonesia. Jika data valid, sistem membuat akun melalui Supabase Auth dan memeriksa apakah sesi langsung tersedia. Pengguna yang sudah memiliki sesi diarahkan ke verifikasi nomor telepon, sedangkan jika sesi belum tersedia sistem mengarahkan ke halaman login dengan instruksi verifikasi.

### 02. Login (Email/Password dan Google OAuth)
Diagram ini menjelaskan dua jalur masuk: email/password dan Google OAuth. Pada login email/password, sistem memvalidasi input, menerapkan pembatasan percobaan, dan memverifikasi kredensial ke Supabase Auth. Pada Google OAuth, pengguna diarahkan ke penyedia Google lalu kembali ke callback untuk penukaran kode sesi. Setelah login berhasil, sistem memeriksa status verifikasi nomor telepon dan mengarahkan pengguna ke halaman verifikasi atau ke halaman tujuan asal melalui parameter redirect yang aman.

### 03. Verifikasi Nomor Telepon dengan OTP
Diagram ini menunjukkan proses verifikasi nomor telepon menggunakan OTP. Sistem memvalidasi sesi dan nomor, membatasi permintaan OTP berdasarkan cooldown 60 detik serta maksimum 5 permintaan per jam per pengguna atau IP hash. Kode OTP dibuat, disimpan sebagai hash dengan masa berlaku 5 menit, lalu dikirim melalui provider OTP. Saat verifikasi, sistem memeriksa kode, jumlah percobaan maksimal 5 kali, dan kedaluwarsa OTP. Jika valid, nomor disimpan sebagai terverifikasi di profil pengguna.

### 04. Menjelajah dan Mencari Layanan oleh Guest
Diagram ini menggambarkan alur guest dalam menjelajah layanan Akbar Wisata tanpa login. Guest dapat membuka halaman beranda, daftar bus, hotel, atau paket tour, lalu menggunakan pencarian dan filter yang tersedia. Sistem mengambil data dari Supabase dan menampilkan hasil atau status kosong. Saat guest membuka detail dan menekan tombol pesan, sistem mengarahkan ke halaman login dengan parameter redirectTo agar setelah login pengguna kembali ke tujuan awal.

### 05. Pemesanan Tiket Bus
Diagram ini menjelaskan alur pemesanan tiket bus. Pengguna memilih tanggal keberangkatan dan kursi, mengisi data yang diperlukan, lalu dapat menerapkan kode promo dan menyetujui S&K. Sistem memvalidasi sesi, status verifikasi telepon, persetujuan S&K, dan ketersediaan kursi. Pembuatan pesanan dilakukan melalui RPC create_booking_secure yang memeriksa stok bus, konflik kursi, promo, dan menyimpan pesanan. Jika berhasil, pengguna diarahkan ke halaman pembayaran.

### 06. Pemesanan Kamar Hotel
Diagram ini menjelaskan pemesanan kamar hotel. Pengguna memilih tanggal check-in dan check-out, jumlah tamu dan kamar, lalu dapat memasukkan kode promo dan menyetujui S&K. Sistem memvalidasi data awal dan memanggil RPC create_booking_secure. RPC memeriksa tanggal, ketersediaan inventori kamar per malam, harga override, promo, dan persetujuan S&K. Jika stok cukup, pesanan disimpan dan pengguna diarahkan ke pembayaran.

### 07. Pemesanan Paket Tour
Diagram ini menggambarkan pemesanan paket tour. Pengguna memilih tanggal, jumlah peserta, titik penjemputan, dan jam penjemputan wajib, lalu dapat menambahkan kode promo dan menyetujui S&K. Sistem memvalidasi input termasuk jam jemput yang hanya boleh 04.00, 09.00, atau 23.00 WIB. RPC create_booking_secure memvalidasi ulang telepon terverifikasi, S&K, data pickup, jam jemput, dan promo sebelum menyimpan pesanan. Catatan: UI menampilkan minimal 2 peserta, tetapi validasi schema/RPC saat ini menerima quantity >= 1; diagram menandai kondisi sesuai kode.

### 08. Pembayaran melalui Midtrans
Diagram ini menjelaskan proses pembayaran Midtrans. Sistem membuat transaksi Snap untuk pesanan pending milik pengguna yang belum kedaluwarsa, dengan batas bayar 24 jam. Pengguna menyelesaikan pembayaran di popup Snap. Status dapat disinkronkan melalui polling status atau webhook notifikasi Midtrans. Sistem memverifikasi signature/notifikasi, mencocokkan nominal, memperbarui status pembayaran dan pesanan, serta mengirim email konfirmasi saat pembayaran pertama kali berhasil. Status gagal atau kedaluwarsa memperbarui payment_status tanpa mengubah alur sukses.

### 09. Pembatalan Pesanan dan Refund oleh User
Diagram ini menunjukkan dua jalur pembatalan oleh pengguna. Untuk pesanan belum dibayar yang masih pending, pengguna dapat langsung membatalkan dan sistem menjalankan RPC cancel_own_booking untuk mengubah status, melepas stok, dan mengembalikan kuota promo. Untuk pesanan sudah dibayar namun belum dikonfirmasi mitra, pengguna mengajukan pembatalan dengan alasan; sistem menjalankan RPC cancel_booking_request yang menandai refund diajukan dan melepas stok. Pesanan yang sudah diproses mitra tidak dapat dibatalkan sendiri.

### 10. Pemberian Ulasan
Diagram ini menjelaskan proses pemberian ulasan setelah pesanan memenuhi syarat. Pengguna memilih pesanan di riwayat, mengisi rating dan komentar, lalu sistem memvalidasi input. Sistem memastikan pesanan milik pengguna, berstatus dikonfirmasi atau selesai, dan belum pernah diulas. Jika semua syarat terpenuhi, ulasan disimpan ke database dan cache ulasan diperbarui.

### 11. Pengiriman Pesan CS dan Balasan Admin
Diagram ini menggambarkan alur pengiriman pesan customer service dan tindak lanjut admin. Pengguna atau guest mengisi formulir CS, sistem memeriksa honeypot, validasi input, dan batas pengiriman sederhana. Pesan disimpan ke tabel cs_messages. Di sisi admin, pesan dapat ditandai dibaca, dibalas, diubah statusnya, atau dihapus. Saat admin membalas, sistem menyimpan balasan, memperbarui status menjadi dibalas, dan mencatat waktu serta admin pembalas.

### 12. Admin Memproses dan Mengonfirmasi Pesanan
Diagram ini menjelaskan pemrosesan pesanan oleh admin. Admin meninjau pesanan yang sudah dibayar, lalu dapat mengonfirmasi atau menandai gagal. Konfirmasi hanya dapat dilakukan jika payment_status paid dan fulfillment masih menunggu konfirmasi. Sistem menyimpan data mitra, memperbarui status, dapat membuat voucher, dan mengirim email konfirmasi. Jika pesanan ditandai gagal, sistem menyimpan alasan, melepas stok, menandai refund diproses untuk pesanan berbayar, dan mengirim email kegagalan.

### 13. Admin Mengelola Data Master
Diagram ini merangkum alur CRUD data master oleh admin untuk destinasi, hotel dan kamar, tour, bus dan PO, serta terminal. Admin memilih entitas dan aksi tambah, ubah, hapus, atau nonaktifkan. Sistem memvalidasi hak akses admin dan data input, lalu mengeksekusi operasi database. Untuk data yang memiliki relasi pesanan, penghapusan dapat ditolak dan admin diminta menonaktifkan data tersebut. Setelah berhasil, cache/path terkait direvalidasi.

### 14. Admin Mengelola Diskon dan Stok per Tanggal
Diagram ini menggabungkan pengelolaan diskon dan stok per tanggal oleh admin. Untuk diskon, admin dapat menambah, mengubah, mengaktifkan/nonaktifkan, atau menghapus kode promo dengan validasi data dan keunikan kode. Untuk stok, admin membuka rentang tanggal bus atau kamar, mengatur kuota/harga override, serta dapat memperbarui atau menutup baris inventori. Sistem menolak rentang terlalu besar, kuota di bawah pemakaian, atau penghapusan baris inventori yang sudah terpakai.

### 15. Admin Melihat Laporan Pendapatan dan Mengunduh XLSX
Diagram ini menjelaskan alur admin melihat laporan pendapatan dan mengunduh XLSX. Admin membuka halaman pendapatan, sistem memvalidasi akses admin dan parameter filter, lalu mengambil ringkasan serta transaksi dari sumber data. Admin dapat meninjau metrik di layar atau meminta ekspor. Saat ekspor diminta, sistem menghasilkan file XLSX dan mengirimkannya sebagai unduhan. Jika parameter tidak valid atau terjadi kegagalan, sistem menampilkan error.

### 16. Admin Mengelola Pengguna dan Role
Diagram ini menjelaskan pengelolaan role pengguna oleh admin. Admin memilih pengguna dan role baru, kemudian sistem memvalidasi bahwa pemanggil adalah admin dan role target valid. Jika admin mencoba menurunkan dirinya sendiri dari admin menjadi user, sistem memeriksa apakah masih ada admin lain. Jika admin tersebut satu-satunya admin, perubahan ditolak. Jika valid, sistem menjalankan RPC admin_set_role dan mencatat log aksi.

### 17. Halaman Home
Diagram ini menggambarkan aktivitas pengguna pada halaman Home Akbar Wisata. Saat halaman dibuka, sistem menampilkan hero, tab pencarian, destinasi populer, paket tour unggulan, keunggulan, testimoni, dan CTA. Data destinasi dan paket tour dimuat dari katalog. Pengguna dapat melakukan pencarian cepat, memilih destinasi/paket, atau menekan CTA untuk melihat layanan. Jika data gagal dimuat, sistem menampilkan fallback/skeleton dan pengguna tetap dapat bernavigasi.

### 18. Halaman Login
Diagram ini berfokus pada interaksi pengguna di halaman Login. Pengguna dapat memasukkan email dan password atau memilih login Google. Sistem memvalidasi input, membatasi percobaan, dan memverifikasi kredensial. Jika login berhasil, sistem memeriksa status verifikasi telepon dan mengarahkan ke halaman tujuan atau verifikasi telepon. Jika gagal, pesan error ditampilkan dan pengguna tetap di halaman login.

### 19. Halaman Bus
Diagram ini menjelaskan aktivitas pada halaman daftar bus. Sistem memuat data bus dan perusahaan bus, lalu menampilkan daftar beserta filter/pencarian. Pengguna dapat mencari rute, memfilter hasil, membuka detail bus, atau melanjutkan ke pemesanan. Jika hasil tidak ditemukan, sistem menampilkan status kosong. Saat memilih pesan, pengguna diarahkan ke alur pemesanan yang membutuhkan login.

### 20. Halaman Hotel
Diagram ini menggambarkan aktivitas pada halaman hotel. Sistem memuat data hotel dan kamar untuk menentukan harga mulai, lalu menampilkan daftar hotel. Pengguna dapat mencari, memfilter, melihat detail hotel, dan memilih kamar untuk dipesan. Jika tidak ada hasil, sistem menampilkan status kosong. Saat melanjutkan pemesanan, pengguna diarahkan ke halaman booking hotel dengan pemeriksaan login.

### 21. Halaman Pembayaran
Diagram ini menjelaskan aktivitas pada halaman pembayaran. Sistem memverifikasi kepemilikan pesanan, menampilkan ringkasan, status, countdown batas bayar 24 jam, dan tombol bayar. Jika pesanan sudah lunas atau kedaluwarsa, halaman menampilkan status yang sesuai. Saat user menekan bayar, sistem membuat/memakai token Snap Midtrans dan membuka popup pembayaran. Setelah callback, status disinkronkan dan user diarahkan ke halaman selesai.

### 22. Halaman Admin
Diagram ini menggambarkan aktivitas pada halaman dashboard admin. Sistem memverifikasi sesi dan role admin sebelum menampilkan konten. Jika bukan admin, akses ditolak. Jika admin valid, sistem memuat ringkasan pendapatan, metrik pesanan, pengguna, ulasan, diskon, dan pesan CS baru dari database. Admin dapat melihat ringkasan atau memilih akses cepat ke modul manajemen.

### 23. Halaman Pemesanan
Diagram ini menggambarkan aktivitas umum pada halaman pemesanan bus, hotel, atau tour. Sistem memastikan user login dan memuat data item yang dipesan. User mengisi data pemesanan, memilih opsi yang relevan, dapat menerapkan promo, dan menyetujui S&K. Sistem memvalidasi input dan status verifikasi telepon. Jika valid, pesanan dibuat melalui RPC dan user diarahkan ke halaman pembayaran; jika tidak, pesan error ditampilkan.

## Aturan yang digambar beserta sumber

- [01] Validasi field registrasi (nama, email, telepon, password) â€” lib/actions/auth.ts:54-61,89-97, lib/validations/auth.ts
- [01] Rate limit pendaftaran â€” lib/actions/auth.ts:99-101, lib/security/rate-limit.ts
- [01] Normalisasi nomor telepon Indonesia â€” lib/actions/auth.ts:103-108, lib/otp.ts
- [01] Email sudah terdaftar ditolak â€” lib/actions/auth.ts:132-135
- [01] Jika session tidak ada redirect ke /login?verifikasi=1 â€” lib/actions/auth.ts:138-140
- [01] Jika session ada redirect ke verifikasi telepon bila belum verified â€” lib/actions/auth.ts:142-143,28-48
- [02] Validasi login dan rate limit â€” lib/actions/auth.ts:50-64
- [02] Kredensial salah menampilkan error generik â€” lib/actions/auth.ts:71-79
- [02] Redirect aman hanya path internal â€” lib/actions/auth.ts:23-25, lib/utils.ts:safeInternalPath
- [02] Google OAuth callback menukar code dan cek phone_verified_at â€” app/(site)/auth/callback/route.ts:16-51
- [02] Proxy redirect ke login dengan redirectTo â€” proxy.ts:57-63
- [03] Cooldown kirim ulang 60 detik â€” lib/actions/phone-verification.ts:26,119-127
- [03] TTL OTP 5 menit â€” lib/actions/phone-verification.ts:27,146
- [03] Maksimal 5 permintaan per jam per user/IP hash â€” lib/actions/phone-verification.ts:28,129-136
- [03] Maksimal 5 percobaan verifikasi â€” lib/actions/phone-verification.ts:29,226-235,252-266
- [03] Nomor terverifikasi akun lain ditolak generik â€” lib/actions/phone-verification.ts:78-86
- [03] Verifikasi idempoten jika sudah terverifikasi â€” lib/actions/phone-verification.ts:202-204
- [04] Halaman booking dilindungi proxy dan redirect ke login dengan redirectTo â€” proxy.ts:57-63,75-85
- [04] Guest dapat melihat daftar/detail layanan publik â€” app/(site)/bus, app/(site)/hotel, app/(site)/tour
- [04] Aksi pesan dari halaman booking butuh login â€” app/(site)/booking/*/page.tsx
- [05] Harus login dan nomor telepon terverifikasi â€” lib/actions/booking.ts:52-65, proxy.ts
- [05] S&K wajib disetujui â€” lib/validations/booking.ts:57-62,81-90, create_booking_secure 0020
- [05] Cek ketersediaan kursi dan konflik kursi di RPC â€” supabase/migrations/0020_phone_otp_verification.sql:create_booking_secure
- [05] Promo divalidasi di server â€” lib/actions/booking.ts:105-132, create_booking_secure
- [05] Berhasil membuat pesanan redirect ke /pembayaran/[bookingId] â€” lib/actions/booking.ts:101-102
- [06] Tanggal check-in/out wajib dan check-out harus setelah check-in â€” create_booking_secure 0020 hotel branch
- [06] Stok kamar dicek per malam di room_inventory â€” supabase/migrations/0013_inventory.sql, 0020 create_booking_secure
- [06] S&K wajib dan telepon harus terverifikasi â€” lib/actions/booking.ts, bookingPayloadSchema, create_booking_secure
- [06] Promo divalidasi server-side â€” lib/actions/booking.ts, create_booking_secure
- [07] Jam jemput wajib dan hanya 04:00/09:00/23:00 WIB â€” lib/constants.ts, lib/validations/booking.ts:35-39, lib/actions/booking.ts:72-80, create_booking_secure 0020
- [07] Titik penjemputan tour wajib (alamat minimal 10, kota wajib) â€” lib/validations/booking.ts:13-24, create_booking_secure 0020
- [07] S&K wajib dan telepon terverifikasi â€” lib/actions/booking.ts:57-65, bookingPayloadSchema, create_booking_secure
- [07] Ketidaksesuaian minimal peserta: UI teks min 2, schema/RPC min 1 â€” components/booking/TourBookingForm.tsx:155-168, lib/validations/booking.ts:72, create_booking_secure
- [08] Batas bayar 24 jam â€” app/api/payment/create/route.ts:17,240
- [08] Token Snap dapat dipakai ulang bila masih berlaku â€” app/api/payment/create/route.ts:167-177
- [08] Webhook verifikasi signature â€” app/api/payment/notification/route.ts:32-34
- [08] Nominal gross_amount harus cocok â€” lib/payment/sync.ts:69-83
- [08] Tour paid -> dikonfirmasi; bus/hotel paid -> menunggu konfirmasi â€” lib/payment/sync.ts:90-102
- [09] Cancel unpaid: status pending, payment_status unpaid/failed/expired â€” supabase/migrations/0013_inventory.sql:cancel_own_booking
- [09] Cancel paid sebelum konfirmasi: payment_status paid, status pending, fulfillment menunggu_konfirmasi â€” supabase/migrations/0014_refunds.sql:cancel_booking_request
- [09] Request cancellation melepas stok dan set refund_status diajukan â€” 0014_refunds.sql
- [09] cancel_own_booking melepas stok dan kembalikan used_count promo â€” 0013_inventory.sql
- [10] Ulasan hanya untuk status dikonfirmasi/selesai â€” lib/actions/reviews.ts:8,45-47
- [10] Booking harus milik user â€” lib/actions/reviews.ts:37-44
- [10] Satu booking hanya satu ulasan â€” lib/actions/reviews.ts:49-55
- [10] Rating/komentar divalidasi schema â€” lib/actions/reviews.ts:20-26
- [11] Honeypot spam: jika terisi, sistem pura-pura sukses â€” lib/actions/cs.ts:27-32
- [11] Rate limit 10 detik per IP (in-memory) â€” lib/actions/cs.ts:12,46-53
- [11] Admin update status/balasan â€” lib/actions/admin/cs-messages.ts:21-74
- [11] Balasan mengisi replied_at/replied_by dan status dibalas â€” lib/actions/admin/cs-messages.ts:46-55
- [12] Pesanan baru bisa dikonfirmasi bila sudah dibayar â€” lib/actions/admin/bookings.ts:58-64, fulfillment.ts:123-125
- [12] Konfirmasi idempoten dengan kondisi fulfillment menunggu_konfirmasi â€” lib/actions/admin/fulfillment.ts:128-147
- [12] Tandai gagal melepas stok dan set refund diproses jika paid â€” lib/actions/admin/fulfillment.ts:209-256
- [12] Email/voucher diproses setelah update status â€” lib/actions/admin/fulfillment.ts:157-183,235-256
- [13] Aksi admin membutuhkan konteks admin â€” lib/admin/action-context.ts, requireAdminActionContext
- [13] Hapus dapat ditolak bila sudah direferensikan booking â€” lib/actions/admin/catalog.ts:180-194,276-287,360-371,443-454,535-546
- [13] Toggle aktif/nonaktif tersedia untuk data master â€” lib/actions/admin/catalog.ts, terminals.ts
- [13] Revalidasi tag/path setelah perubahan â€” lib/actions/admin/catalog.ts:32-41
- [14] Diskon: validasi schema, kode unik uppercase â€” lib/actions/admin/discounts.ts:26-71
- [14] Rentang inventori maksimal 92 hari â€” lib/actions/admin/inventory.ts:13,52-55,147-150
- [14] Kuota tidak boleh lebih kecil dari booked â€” lib/actions/admin/inventory.ts:106-113,220-224
- [14] Baris inventori dengan booked > 0 tidak bisa dihapus â€” lib/actions/admin/inventory.ts:261-264
- [15] Halaman/API admin butuh akses admin â€” app/admin/layout.tsx, lib/admin/require-admin.ts, action/API admin
- [15] Ekspor pendapatan melalui endpoint export â€” app/api/admin/revenue/export/route.ts, lib/server/revenue-export.ts
- [15] Filter/periode diproses server-side â€” app/api/admin/revenue/report/route.ts, transactions/route.ts
- [16] Role hanya user/admin â€” lib/validations/admin.ts roleSchema, lib/actions/admin/users.ts:27-34
- [16] Pemanggil harus admin, dicek ulang via RPC is_admin â€” lib/actions/admin/users.ts:39-47
- [16] Admin terakhir tidak boleh menurunkan dirinya sendiri â€” lib/actions/admin/users.ts:49-59
- [16] Perubahan role melalui RPC admin_set_role dan dicatat log â€” lib/actions/admin/users.ts:61-69
- [17] Home memuat hero, search tabs, destinasi, tour, why choose us, testimoni, CTA â€” app/(site)/page.tsx
- [17] Destinasi dimuat untuk search tabs â€” components/home/HeroSection.tsx:getDestinations
- [17] Paket tour di-stream dengan Suspense/fallback â€” app/(site)/page.tsx:16-39
- [18] Form login mendukung email/password dan Google â€” components/auth/LoginForm.tsx, GoogleButton.tsx
- [18] redirectTo/redirect dipertahankan untuk kembali ke tujuan â€” components/auth/LoginForm.tsx, lib/actions/auth.ts
- [18] Setelah login dicek phone_verified_at â€” lib/actions/auth.ts:redirectSetelahMasuk
- [19] Halaman bus memuat buses dan bus companies â€” app/(site)/bus/page.tsx:getBuses,getBusCompanies
- [19] Pencarian/filter dilakukan di client list â€” components/bus/BusListClient.tsx
- [19] Booking bus butuh login/redirect â€” proxy.ts, app/(site)/booking/bus/[id]/page.tsx
- [20] Halaman hotel memuat hotels dan rooms, menghitung startPrice â€” app/(site)/hotel/page.tsx
- [20] Daftar/filter hotel ditangani HotelListClient â€” components/hotel/HotelListClient.tsx
- [20] Pemesanan hotel membutuhkan login â€” proxy.ts, booking hotel page
- [21] Halaman payment hanya untuk pemilik booking â€” app/(site)/pembayaran/[bookingId]/page.tsx:65-80
- [21] Status paid menampilkan lunas; expired menampilkan kedaluwarsa â€” pembayaran page:136-165
- [21] PayButton membuat Snap token dan sinkronisasi status â€” components/payment/PayButton.tsx, /api/payment/create,/status
- [22] Admin layout memeriksa user dan role admin â€” app/admin/layout.tsx, AdminAuthGuard
- [22] Ringkasan memuat metrik via RPC/count query â€” app/admin/page.tsx:74-98
- [22] Akses cepat ke pesanan, pesan CS, diskon, ulasan, pengguna â€” app/admin/page.tsx:189-221
- [23] Halaman booking membutuhkan user login â€” app/(site)/booking/*/page.tsx redirect login
- [23] Form booking memeriksa verifikasi telepon, S&K, dan data spesifik â€” components/booking/*Form.tsx, lib/actions/booking.ts
- [23] Pemesanan sukses diarahkan ke pembayaran â€” lib/actions/booking.ts:101-102

## Aturan yang tidak dapat diverifikasi dari kode

- Tidak ada (semua aturan utama yang digambar memiliki referensi kode/migrasi yang diperiksa).

## Catatan perbedaan kode vs prompt
- Prompt menyebut "minimal 2 peserta tour"; UI menampilkan minimal 2 peserta, tetapi validasi `bookingPayloadSchema` menerima `quantity >= 1` dan RPC `create_booking_secure` tidak memaksa minimal 2. Diagram tour menandai ini sebagai ketidaksesuaian kode.
- Aksi `requestBookingCancellation` (pembatalan berbayar sebelum konfirmasi) ada di backend/RPC, tetapi UI pemicu eksplisit di komponen riwayat tidak ditemukan saat pemeriksaan cepat; diagram tetap mencakup alur karena diminta prompt dan didukung kode backend.
- Aksi fulfillment admin (`confirmBooking`, `markBookingFailed`, voucher, resend email) ada di backend, namun wiring UI OrderManager saat ini terlihat menggunakan status generik; diagram menunjukkan alur backend yang tersedia.
- Halaman `/admin/stok` direferensikan oleh aksi inventori, tetapi keberadaan page route perlu dikonfirmasi saat implementasi UI stok; diagram stok dibuat berdasarkan aksi backend yang ada.

## Validasi
- XML diperiksa dengan parser PowerShell `[xml]` (jika dijalankan oleh skrip).
- ID sel dicek unik, edge dicek source/target valid.
- Setiap diagram dicek: tepat 1 initial, >=1 final, decision punya >=2 cabang, setiap cabang decision punya guard, node tidak buntu.
- Tidak ada klaim pengujian visual di aplikasi draw.io desktop kecuali diekspor/dibuka manual.
