# Use Case Diagram Akbar Wisata

Tanggal: 1 Mei 2026

## File

- Diagram draw.io: `laporan/diagram/use-case-akbar-wisata.drawio`
- Generator: `scripts/generate-usecase.mjs`
- Perintah regenerate: `npm run usecase:generate`

## Cara membuka

1. Buka https://app.diagrams.net
2. Pilih **File > Open from > Device**
3. Pilih file `laporan/diagram/use-case-akbar-wisata.drawio`
4. Gunakan tab halaman di bawah: **Use Case Ringkas**, **Use Case Lengkap**, **Use Case per Aktor**

## Cara ekspor

- PNG: **File > Export as > PNG** (atur Scale 2x, centang Border/Selection sesuai kebutuhan)
- SVG: **File > Export as > SVG**
- PDF: **File > Export as > PDF**

Jika draw.io Desktop/CLI terpasang, ekspor otomatis dapat dilakukan dengan:

```bash
drawio -x -f png -s 2 -o laporan/diagram/use-case-akbar-wisata.png laporan/diagram/use-case-akbar-wisata.drawio
drawio -x -f svg -o laporan/diagram/use-case-akbar-wisata.svg laporan/diagram/use-case-akbar-wisata.drawio
```

## Ringkasan Aktor

| Aktor | Deskripsi |
|---|---|
| Guest | Pengunjung belum login. Dapat melihat informasi publik, mengirim CS, daftar/login. Saat mencoba booking diarahkan ke login. |
| User | Pelanggan terautentikasi. Mewarisi kemampuan Guest dan dapat melakukan pemesanan, pembayaran, profil, riwayat, ulasan. |
| Admin | Pengelola dengan `role = admin`. Akses area admin dilindungi `proxy.ts`, layout admin, dan server action/RPC admin. |

## Tabel Use Case

| ID | Nama | Aktor | Deskripsi | Prasyarat |
|---|---|---|---|---|
| UC01 | Melihat Beranda | Guest | Melihat halaman utama berisi destinasi, paket unggulan, dan pencarian cepat. | Pengunjung mengakses situs. |
| UC02 | Mencari dan Memfilter Bus/Hotel/Paket Tour | Guest | Mencari dan memfilter daftar bus, hotel, atau paket tour berdasarkan kriteria. | Halaman daftar tersedia. |
| UC03 | Melihat Detail Bus/Hotel/Paket Tour | Guest | Melihat detail layanan termasuk informasi terminal bus dan titik/jam penjemputan tour. | Item dipilih dari daftar atau URL langsung. |
| UC04 | Membaca Syarat dan Kebijakan | Guest | Membaca halaman syarat dan ketentuan serta kebijakan pembatalan. | Halaman legal tersedia. |
| UC05 | Mengirim Pesan ke Customer Service | Guest | Mengirim pesan dukungan melalui formulir CS; pengguna login dapat dikaitkan ke akun. | Form CS dapat diakses. |
| UC06 | Mendaftar Akun | Guest | Membuat akun baru dengan nama, email, nomor HP, dan password. | Pengguna belum memiliki akun. |
| UC07 | Login | Guest | Masuk menggunakan email/password atau Google OAuth. | Pengguna memiliki akun atau akun Google. |
| UC08 | Memilih Pesan (Diarahkan ke Login) | Guest | Saat guest mencoba memesan, sistem mengarahkan ke halaman login dengan redirect tujuan. | Guest membuka halaman booking. |
| UC09 | Memesan Tiket Bus | User | Membuat pesanan bus dengan tanggal, kursi, data penumpang, dan persetujuan syarat. | User login dan nomor telepon terverifikasi. |
| UC10 | Memilih Kursi | User | Memilih kursi bus yang tersedia untuk tanggal keberangkatan. | User berada di form pemesanan bus. |
| UC11 | Memesan Kamar Hotel | User | Membuat pesanan kamar hotel dengan tanggal menginap, kamar, dan jumlah tamu. | User login dan nomor telepon terverifikasi. |
| UC12 | Memesan Paket Tour | User | Membuat pesanan paket tour dengan tanggal, peserta, dan titik/jam penjemputan. | User login dan nomor telepon terverifikasi. |
| UC13 | Memilih Titik dan Jam Jemput | User | Mengisi alamat, kota, catatan, koordinat opsional, dan jam jemput tour. | User berada di form pemesanan tour. |
| UC14 | Menyetujui Syarat dan Ketentuan | User | Menyetujui syarat dan ketentuan sebelum pemesanan dapat dikirim. | User mengisi form pemesanan. |
| UC15 | Menerapkan Kode Promo | User | Menerapkan kode promo untuk mendapatkan potongan harga saat pemesanan. | User berada di form pemesanan dan memiliki kode promo. |
| UC16 | Membayar Pesanan via Midtrans | User | Membayar pesanan melalui Midtrans Snap dari halaman pembayaran atau riwayat. | Booking pending dan belum kedaluwarsa. |
| UC17 | Melihat Riwayat Pesanan | User | Melihat daftar pesanan aktif dan dibatalkan beserta status pembayaran/pemenuhan. | User login. |
| UC18 | Membatalkan Pesanan Belum Dibayar | User | Membatalkan pesanan pending yang belum dibayar dari riwayat. | Booking berstatus pending dan belum dibayar. |
| UC19 | Mengunduh Voucher *(rencana)* | User | Mengunduh voucher pesanan yang sudah terkonfirmasi melalui signed URL. | Pesanan terkonfirmasi dan voucher tersedia. |
| UC20 | Memberi Ulasan | User | Memberi rating dan komentar untuk pesanan yang sudah selesai dan dibayar. | Booking selesai/dikonfirmasi sesuai aturan dan belum pernah diulas. |
| UC21 | Logout | User | Keluar dari sesi pengguna. | User sedang login. |
| UC22 | Verifikasi Nomor Telepon (OTP) | User | Memverifikasi nomor telepon dengan OTP sebelum dapat melakukan pemesanan. | User login. |
| UC23 | Mengelola Profil | User | Mengubah nama, nomor telepon, avatar, dan kata sandi. | User login. |
| UC24 | Melihat Balasan Pesan CS | User | Melihat pesan CS yang pernah dikirim beserta balasan admin. | User login dan pernah mengirim pesan CS. |
| UC25 | Login Admin | Admin | Masuk ke area admin; akses dibatasi oleh pemeriksaan role admin. | Akun memiliki role admin. |
| UC26 | Mengelola Destinasi | Admin | Membuat, mengubah, mengaktifkan/nonaktifkan, dan menghapus destinasi. | Admin login. |
| UC27 | Mengelola Hotel dan Kamar | Admin | Mengelola data hotel dan kamar, termasuk status aktif dan penghapusan aman. | Admin login. |
| UC28 | Mengelola Paket Tour | Admin | Mengelola paket tour, itinerary, fasilitas include/exclude, dan status aktif. | Admin login. |
| UC29 | Mengelola Bus dan PO | Admin | Mengelola perusahaan otobus dan jadwal bus. | Admin login. |
| UC30 | Mengelola Terminal | Admin | Mengelola data terminal naik/turun bus. | Admin login. |
| UC31 | Mengelola Diskon | Admin | Mengelola kode/promo diskon, periode, kuota, dan status aktif. | Admin login. |
| UC32 | Mengelola Stok per Tanggal *(rencana)* | Admin | Mengelola inventori bus/kamar per tanggal (buka/tutup/kuota/harga). | Admin login. |
| UC33 | Melihat dan Memproses Pesanan | Admin | Melihat daftar pesanan, memfilter, dan memproses status/aksi operasional. | Admin login. |
| UC34 | Mengubah Status Pesanan | Admin | Mengubah status pesanan dengan validasi pembayaran di server. | Admin membuka detail/daftar pesanan. |
| UC35 | Mengunggah/Generate Voucher *(rencana)* | Admin | Menghasilkan atau mengunggah voucher untuk pesanan terkonfirmasi. | Pesanan memenuhi syarat voucher. |
| UC36 | Memproses Refund *(rencana)* | Admin | Memproses refund pesanan yang dibatalkan/gagal sesuai kebijakan. | Pesanan memiliki status refund yang sesuai. |
| UC37 | Membalas Pesan CS | Admin | Membaca, membalas, mengubah status, atau menghapus pesan customer service. | Admin login. |
| UC38 | Moderasi Ulasan | Admin | Menampilkan/menyembunyikan atau menghapus ulasan pengguna. | Admin login. |
| UC39 | Mengelola Pengguna dan Role | Admin | Melihat pengguna dan mengubah role antara user dan admin dengan pengaman server. | Admin login. |
| UC40 | Melihat Laporan Pendapatan | Admin | Melihat ringkasan dan transaksi pendapatan berdasarkan periode/filter. | Admin login. |
| UC41 | Mengunduh Laporan XLSX | Admin | Mengekspor laporan pendapatan ke format XLSX. | Admin berada di laporan pendapatan. |
| UC42 | Melihat Jejak Keamanan | Admin | Melihat audit/security events seperti login gagal, aksi admin, dan pembatasan laju. | Admin login; migrasi security events tersedia. |

## Pemetaan Use Case ke Halaman/Rute

| ID | Nama | Rute/Komponen |
|---|---|---|
| UC01 | Melihat Beranda | `/` |
| UC02 | Mencari dan Memfilter Bus/Hotel/Paket Tour | `/bus`, `/hotel`, `/tour` |
| UC03 | Melihat Detail Bus/Hotel/Paket Tour | `/bus/[id]`, `/hotel/[id]`, `/tour/[slug]` |
| UC04 | Membaca Syarat dan Kebijakan | `/syarat-ketentuan`, `/kebijakan-pembatalan` |
| UC05 | Mengirim Pesan ke Customer Service | `/cs` |
| UC06 | Mendaftar Akun | `/register` |
| UC07 | Login | `/login`, `/auth/callback` |
| UC08 | Memilih Pesan (Diarahkan ke Login) | `/booking/bus/[id]`, `/booking/hotel/[id]`, `/booking/tour/[id]`, `proxy.ts` |
| UC09 | Memesan Tiket Bus | `/booking/bus/[id]`, `components/booking/BusBookingForm.tsx`, `lib/actions/booking.ts` |
| UC10 | Memilih Kursi | `components/booking/BusSeatPicker.tsx` |
| UC11 | Memesan Kamar Hotel | `/booking/hotel/[id]`, `components/booking/HotelBookingForm.tsx` |
| UC12 | Memesan Paket Tour | `/booking/tour/[id]`, `components/booking/TourBookingForm.tsx` |
| UC13 | Memilih Titik dan Jam Jemput | `components/tour/PickupPointForm.tsx`, `lib/validations/booking.ts` |
| UC14 | Menyetujui Syarat dan Ketentuan | `components/booking/TermsAgreement.tsx` |
| UC15 | Menerapkan Kode Promo | `components/booking/PromoCodeInput.tsx`, `lib/actions/booking.ts` |
| UC16 | Membayar Pesanan via Midtrans | `/pembayaran/[bookingId]`, `/api/payment/create`, `/api/payment/status`, `/api/payment/notification` |
| UC17 | Melihat Riwayat Pesanan | `/riwayat` |
| UC18 | Membatalkan Pesanan Belum Dibayar | `components/booking/BookingCard.tsx`, `lib/actions/booking.ts` |
| UC19 | Mengunduh Voucher | `/api/voucher/[bookingId]`, `lib/voucher.ts` |
| UC20 | Memberi Ulasan | `components/booking/ReviewButton.tsx`, `lib/actions/reviews.ts` |
| UC21 | Logout | `lib/actions/auth.ts`, `components/layout/UserMenu.tsx` |
| UC22 | Verifikasi Nomor Telepon (OTP) | `/verifikasi-telepon`, `components/auth/PhoneVerification.tsx`, `lib/actions/phone-verification.ts` |
| UC23 | Mengelola Profil | `/profile`, `components/profile/ProfileForm.tsx`, `lib/actions/auth.ts` |
| UC24 | Melihat Balasan Pesan CS | `/cs`, `components/cs/MyMessages.tsx` |
| UC25 | Login Admin | `/login`, `/admin/layout.tsx`, `lib/admin/require-admin.ts` |
| UC26 | Mengelola Destinasi | `/admin/tour/destinasi`, `/admin/destinasi`, `lib/actions/admin/catalog.ts` |
| UC27 | Mengelola Hotel dan Kamar | `/admin/hotel`, `lib/actions/admin/catalog.ts` |
| UC28 | Mengelola Paket Tour | `/admin/tour`, `lib/actions/admin/catalog.ts` |
| UC29 | Mengelola Bus dan PO | `/admin/bus`, `lib/actions/admin/catalog.ts` |
| UC30 | Mengelola Terminal | `/admin/terminal`, `lib/actions/admin/terminals.ts` |
| UC31 | Mengelola Diskon | `/admin/diskon`, `lib/actions/admin/discounts.ts` |
| UC32 | Mengelola Stok per Tanggal | `lib/actions/admin/inventory.ts`, `supabase/migrations/0013_inventory.sql` |
| UC33 | Melihat dan Memproses Pesanan | `/admin/pesanan`, `components/admin/OrderManager.tsx`, `lib/actions/admin/bookings.ts` |
| UC34 | Mengubah Status Pesanan | `lib/actions/admin/bookings.ts` |
| UC35 | Mengunggah/Generate Voucher | `lib/actions/admin/fulfillment.ts`, `lib/voucher.ts` |
| UC36 | Memproses Refund | `supabase/migrations/0014_refunds.sql` |
| UC37 | Membalas Pesan CS | `/admin/pesan-cs`, `lib/actions/admin/cs-messages.ts` |
| UC38 | Moderasi Ulasan | `/admin/ulasan`, `lib/actions/admin/reviews.ts` |
| UC39 | Mengelola Pengguna dan Role | `/admin/pengguna`, `lib/actions/admin/users.ts` |
| UC40 | Melihat Laporan Pendapatan | `/admin/pendapatan`, `components/admin/RevenueReport.tsx` |
| UC41 | Mengunduh Laporan XLSX | `/api/admin/revenue/export`, `lib/server/revenue-export.ts` |
| UC42 | Melihat Jejak Keamanan | `/admin/keamanan` |

## Tabel Deskripsi Use Case (format laporan)

| ID | Nama | Aktor | Deskripsi | Prasyarat | Alur Utama | Alur Alternatif |
|---|---|---|---|---|---|---|
| UC01 | Melihat Beranda | Guest | Melihat halaman utama berisi destinasi, paket unggulan, dan pencarian cepat. | Pengunjung mengakses situs. | 1. Buka halaman beranda.<br/>2. Sistem menampilkan konten beranda dan navigasi.<br/>3. Pengguna dapat memilih menu pencarian atau detail. | 1. Jika data gagal dimuat, sistem menampilkan fallback/skeleton. |
| UC02 | Mencari dan Memfilter Bus/Hotel/Paket Tour | Guest | Mencari dan memfilter daftar bus, hotel, atau paket tour berdasarkan kriteria. | Halaman daftar tersedia. | 1. Pengguna membuka halaman bus/hotel/tour.<br/>2. Pengguna memasukkan filter/pencarian.<br/>3. Sistem menampilkan hasil yang sesuai. | 1. Jika tidak ada hasil, sistem menampilkan status kosong. |
| UC03 | Melihat Detail Bus/Hotel/Paket Tour | Guest | Melihat detail layanan termasuk informasi terminal bus dan titik/jam penjemputan tour. | Item dipilih dari daftar atau URL langsung. | 1. Pengguna membuka halaman detail.<br/>2. Sistem menampilkan informasi layanan, harga, dan detail relevan.<br/>3. Untuk bus, sistem menampilkan terminal naik/turun; untuk tour, informasi penjemputan. | 1. Jika item tidak ditemukan, sistem menampilkan not found. |
| UC04 | Membaca Syarat dan Kebijakan | Guest | Membaca halaman syarat dan ketentuan serta kebijakan pembatalan. | Halaman legal tersedia. | 1. Pengguna membuka halaman syarat atau kebijakan.<br/>2. Sistem menampilkan konten legal.<br/>3. Pengguna dapat kembali ke alur pemesanan. | 1. Konten diambil dari sumber legal yang dikonfigurasi. |
| UC05 | Mengirim Pesan ke Customer Service | Guest | Mengirim pesan dukungan melalui formulir CS; pengguna login dapat dikaitkan ke akun. | Form CS dapat diakses. | 1. Pengguna mengisi nama, email, subjek, telepon, dan pesan.<br/>2. Sistem memvalidasi input dan honeypot/rate limit.<br/>3. Sistem menyimpan pesan CS dan menampilkan konfirmasi. | 1. Jika terlalu cepat mengirim, sistem menolak sementara.<br/>2. Jika database belum lengkap, sistem menampilkan pesan error aman. |
| UC06 | Mendaftar Akun | Guest | Membuat akun baru dengan nama, email, nomor HP, dan password. | Pengguna belum memiliki akun. | 1. Pengguna mengisi formulir daftar.<br/>2. Sistem memvalidasi data dan membuat akun Supabase Auth.<br/>3. Sistem mengarahkan ke verifikasi telepon atau login sesuai status sesi. | 1. Email sudah terdaftar: sistem menampilkan error.<br/>2. Rate limit pendaftaran: sistem menolak sementara. |
| UC07 | Login | Guest | Masuk menggunakan email/password atau Google OAuth. | Pengguna memiliki akun atau akun Google. | 1. Pengguna memasukkan kredensial atau memilih Google.<br/>2. Sistem mengautentikasi dan memuat sesi.<br/>3. Jika nomor belum terverifikasi, sistem mengarahkan ke verifikasi telepon; jika sudah, ke tujuan. | 1. Kredensial salah: pesan error generik.<br/>2. OAuth gagal: kembali ke login dengan error. |
| UC08 | Memilih Pesan (Diarahkan ke Login) | Guest | Saat guest mencoba memesan, sistem mengarahkan ke halaman login dengan redirect tujuan. | Guest membuka halaman booking. | 1. Guest mengakses /booking/*.<br/>2. Sistem mendeteksi belum login.<br/>3. Sistem redirect ke /login?redirectTo=... | 1. Setelah login, pengguna diarahkan kembali ke tujuan. |
| UC09 | Memesan Tiket Bus | User | Membuat pesanan bus dengan tanggal, kursi, data penumpang, dan persetujuan syarat. | User login dan nomor telepon terverifikasi. | 1. User memilih tanggal dan kursi.<br/>2. User mengisi data penumpang.<br/>3. User menyetujui syarat dan mengirim pesanan.<br/>4. Sistem membuat booking melalui RPC aman dan mengarahkan ke pembayaran. | 1. Nomor belum terverifikasi: pemesanan ditolak.<br/>2. Kursi/tanggal tidak tersedia: sistem menolak. |
| UC10 | Memilih Kursi | User | Memilih kursi bus yang tersedia untuk tanggal keberangkatan. | User berada di form pemesanan bus. | 1. Sistem menampilkan ketersediaan kursi.<br/>2. User memilih kursi.<br/>3. Sistem memperbarui ringkasan dan validasi. | 1. Kursi sudah terisi: tidak dapat dipilih. |
| UC11 | Memesan Kamar Hotel | User | Membuat pesanan kamar hotel dengan tanggal menginap, kamar, dan jumlah tamu. | User login dan nomor telepon terverifikasi. | 1. User memilih tanggal check-in/out dan kamar.<br/>2. Sistem mengecek ketersediaan kamar per malam.<br/>3. User menyetujui syarat dan membuat pesanan.<br/>4. Sistem membuat booking dan mengarahkan ke pembayaran. | 1. Tanggal/kamar tidak tersedia: sistem menolak.<br/>2. Nomor belum terverifikasi: ditolak. |
| UC12 | Memesan Paket Tour | User | Membuat pesanan paket tour dengan tanggal, peserta, dan titik/jam penjemputan. | User login dan nomor telepon terverifikasi. | 1. User memilih tanggal dan jumlah peserta.<br/>2. User mengisi titik dan jam penjemputan.<br/>3. User menyetujui syarat dan membuat pesanan.<br/>4. Sistem membuat booking dan mengarahkan ke pembayaran. | 1. Titik/jam jemput tidak lengkap: form tidak dapat dikirim.<br/>2. Nomor belum terverifikasi: ditolak. |
| UC13 | Memilih Titik dan Jam Jemput | User | Mengisi alamat, kota, catatan, koordinat opsional, dan jam jemput tour. | User berada di form pemesanan tour. | 1. User mengisi data titik penjemputan.<br/>2. User memilih jam jemput yang tersedia.<br/>3. Sistem memvalidasi data jemput. | 1. Data jemput tidak valid: sistem menampilkan error. |
| UC14 | Menyetujui Syarat dan Ketentuan | User | Menyetujui syarat dan ketentuan sebelum pemesanan dapat dikirim. | User mengisi form pemesanan. | 1. User mencentang persetujuan syarat.<br/>2. Sistem mengaktifkan tombol buat pesanan bila syarat lain terpenuhi.<br/>3. Nilai persetujuan dikirim dalam payload booking. | 1. Belum disetujui: tombol submit nonaktif. |
| UC15 | Menerapkan Kode Promo | User | Menerapkan kode promo untuk mendapatkan potongan harga saat pemesanan. | User berada di form pemesanan dan memiliki kode promo. | 1. User memasukkan kode promo.<br/>2. Sistem memvalidasi promo melalui server action/RPC.<br/>3. Jika valid, ringkasan harga diperbarui. | 1. Promo tidak valid/habis/tidak berlaku: sistem menampilkan pesan. |
| UC16 | Membayar Pesanan via Midtrans | User | Membayar pesanan melalui Midtrans Snap dari halaman pembayaran atau riwayat. | Booking pending dan belum kedaluwarsa. | 1. User membuka halaman pembayaran.<br/>2. Sistem membuat/memakai token Snap.<br/>3. User menyelesaikan pembayaran di Midtrans.<br/>4. Sistem menyinkronkan status pembayaran. | 1. Pembayaran kedaluwarsa/gagal: sistem menampilkan status.<br/>2. Midtrans belum dikonfigurasi: sistem menampilkan pesan. |
| UC17 | Melihat Riwayat Pesanan | User | Melihat daftar pesanan aktif dan dibatalkan beserta status pembayaran/pemenuhan. | User login. | 1. User membuka halaman riwayat.<br/>2. Sistem memuat booking milik user.<br/>3. Sistem menampilkan status, detail, dan aksi yang tersedia. | 1. Belum ada pesanan: sistem menampilkan empty state. |
| UC18 | Membatalkan Pesanan Belum Dibayar | User | Membatalkan pesanan pending yang belum dibayar dari riwayat. | Booking berstatus pending dan belum dibayar. | 1. User menekan batalkan pada booking.<br/>2. Sistem memanggil RPC cancel_own_booking.<br/>3. Status pesanan diperbarui dan stok/promo disesuaikan oleh server. | 1. Booking tidak memenuhi syarat: pembatalan ditolak. |
| UC19 | Mengunduh Voucher *(rencana)* | User | Mengunduh voucher pesanan yang sudah terkonfirmasi melalui signed URL. | Pesanan terkonfirmasi dan voucher tersedia. | 1. User meminta unduhan voucher.<br/>2. Sistem memverifikasi kepemilikan dan status.<br/>3. Sistem mengarahkan ke signed URL voucher. | 1. Voucher belum tersedia: sistem menampilkan error. |
| UC20 | Memberi Ulasan | User | Memberi rating dan komentar untuk pesanan yang sudah selesai dan dibayar. | Booking selesai/dikonfirmasi sesuai aturan dan belum pernah diulas. | 1. User membuka aksi ulasan di riwayat.<br/>2. User mengisi rating dan komentar.<br/>3. Sistem menyimpan ulasan. | 1. Pesanan belum memenuhi syarat atau sudah diulas: ditolak. |
| UC21 | Logout | User | Keluar dari sesi pengguna. | User sedang login. | 1. User memilih keluar.<br/>2. Sistem mengakhiri sesi Supabase.<br/>3. Sistem mengarahkan ke beranda. | 1. Jika sesi sudah tidak ada, pengguna tetap diarahkan keluar. |
| UC22 | Verifikasi Nomor Telepon (OTP) | User | Memverifikasi nomor telepon dengan OTP sebelum dapat melakukan pemesanan. | User login. | 1. User memasukkan nomor telepon.<br/>2. Sistem mengirim OTP.<br/>3. User memasukkan kode OTP.<br/>4. Sistem menandai nomor terverifikasi. | 1. OTP salah/kedaluwarsa/terlalu banyak percobaan: sistem menolak. |
| UC23 | Mengelola Profil | User | Mengubah nama, nomor telepon, avatar, dan kata sandi. | User login. | 1. User membuka halaman profil.<br/>2. User memperbarui data profil atau password.<br/>3. Sistem memvalidasi dan menyimpan perubahan. | 1. Password saat ini salah atau data tidak valid: sistem menampilkan error. |
| UC24 | Melihat Balasan Pesan CS | User | Melihat pesan CS yang pernah dikirim beserta balasan admin. | User login dan pernah mengirim pesan CS. | 1. User membuka halaman CS.<br/>2. Sistem memuat pesan milik user.<br/>3. Sistem menampilkan status dan balasan admin jika ada. | 1. Belum ada pesan: bagian pesan saya tidak ditampilkan/kosong. |
| UC25 | Login Admin | Admin | Masuk ke area admin; akses dibatasi oleh pemeriksaan role admin. | Akun memiliki role admin. | 1. Admin login melalui halaman login.<br/>2. Sistem memeriksa role admin.<br/>3. Admin diarahkan ke dashboard admin. | 1. Bukan admin: akses admin ditolak/ditampilkan forbidden. |
| UC26 | Mengelola Destinasi | Admin | Membuat, mengubah, mengaktifkan/nonaktifkan, dan menghapus destinasi. | Admin login. | 1. Admin membuka halaman destinasi.<br/>2. Admin menambah atau mengedit destinasi.<br/>3. Sistem menyimpan perubahan dan mencatat log admin. | 1. Validasi gagal atau hapus ditolak: sistem menampilkan error. |
| UC27 | Mengelola Hotel dan Kamar | Admin | Mengelola data hotel dan kamar, termasuk status aktif dan penghapusan aman. | Admin login. | 1. Admin membuka manajemen hotel.<br/>2. Admin menyimpan hotel/kamar.<br/>3. Sistem memvalidasi dan memperbarui katalog. | 1. Hotel/kamar yang pernah dipesan tidak dapat dihapus sembarangan. |
| UC28 | Mengelola Paket Tour | Admin | Mengelola paket tour, itinerary, fasilitas include/exclude, dan status aktif. | Admin login. | 1. Admin membuka manajemen tour.<br/>2. Admin menyimpan paket tour.<br/>3. Sistem memvalidasi slug/data dan memperbarui katalog. | 1. Slug duplikat atau tour pernah dipesan: ditolak sesuai aturan. |
| UC29 | Mengelola Bus dan PO | Admin | Mengelola perusahaan otobus dan jadwal bus. | Admin login. | 1. Admin membuka manajemen bus.<br/>2. Admin menyimpan PO atau jadwal bus.<br/>3. Sistem memvalidasi dan memperbarui data. | 1. Data yang masih direferensikan pesanan tidak dapat dihapus. |
| UC30 | Mengelola Terminal | Admin | Mengelola data terminal naik/turun bus. | Admin login. | 1. Admin membuka manajemen terminal.<br/>2. Admin menambah/mengubah/menghapus terminal.<br/>3. Sistem menyimpan perubahan. | 1. Validasi gagal: sistem menampilkan error. |
| UC31 | Mengelola Diskon | Admin | Mengelola kode/promo diskon, periode, kuota, dan status aktif. | Admin login. | 1. Admin membuka manajemen diskon.<br/>2. Admin menyimpan diskon.<br/>3. Sistem memvalidasi dan memperbarui diskon. | 1. Kode promo duplikat: ditolak. |
| UC32 | Mengelola Stok per Tanggal *(rencana)* | Admin | Mengelola inventori bus/kamar per tanggal (buka/tutup/kuota/harga). | Admin login. | 1. Admin memilih item dan rentang tanggal.<br/>2. Admin mengatur ketersediaan/kuota.<br/>3. Sistem menyimpan inventori. | 1. Rentang terlalu besar atau kuota tidak valid: ditolak. |
| UC33 | Melihat dan Memproses Pesanan | Admin | Melihat daftar pesanan, memfilter, dan memproses status/aksi operasional. | Admin login. | 1. Admin membuka halaman pesanan.<br/>2. Sistem menampilkan daftar pesanan dan filter.<br/>3. Admin melakukan aksi pemrosesan yang tersedia. | 1. Perubahan status tidak valid ditolak server-side. |
| UC34 | Mengubah Status Pesanan | Admin | Mengubah status pesanan dengan validasi pembayaran di server. | Admin membuka detail/daftar pesanan. | 1. Admin memilih status baru.<br/>2. Sistem memvalidasi status dan payment_status.<br/>3. Sistem menyimpan status dan mencatat log. | 1. Konfirmasi/selesai tanpa pembayaran: ditolak. |
| UC35 | Mengunggah/Generate Voucher *(rencana)* | Admin | Menghasilkan atau mengunggah voucher untuk pesanan terkonfirmasi. | Pesanan memenuhi syarat voucher. | 1. Admin memilih generate atau upload voucher.<br/>2. Sistem menyimpan file/metadata voucher.<br/>3. Voucher tersedia untuk alur unduh aman. | 1. Pesanan tidak valid atau file tidak sesuai: ditolak. |
| UC36 | Memproses Refund *(rencana)* | Admin | Memproses refund pesanan yang dibatalkan/gagal sesuai kebijakan. | Pesanan memiliki status refund yang sesuai. | 1. Admin meninjau permintaan refund.<br/>2. Admin memproses refund melalui Midtrans atau manual.<br/>3. Sistem memperbarui status refund. | 1. Refund tidak didukung atau data tidak valid: ditolak. |
| UC37 | Membalas Pesan CS | Admin | Membaca, membalas, mengubah status, atau menghapus pesan customer service. | Admin login. | 1. Admin membuka pesan CS.<br/>2. Admin menulis balasan atau mengubah status.<br/>3. Sistem menyimpan pembaruan dan merevalidasi halaman. | 1. Status tidak valid atau pesan gagal disimpan: error. |
| UC38 | Moderasi Ulasan | Admin | Menampilkan/menyembunyikan atau menghapus ulasan pengguna. | Admin login. | 1. Admin membuka daftar ulasan.<br/>2. Admin mengubah visibilitas atau menghapus ulasan.<br/>3. Sistem menyimpan perubahan. | 1. Operasi gagal: sistem menampilkan error. |
| UC39 | Mengelola Pengguna dan Role | Admin | Melihat pengguna dan mengubah role antara user dan admin dengan pengaman server. | Admin login. | 1. Admin membuka daftar pengguna.<br/>2. Admin mengubah role pengguna.<br/>3. Sistem memvalidasi role, admin terakhir, dan mencatat log. | 1. Admin terakhir tidak bisa menurunkan dirinya sendiri. |
| UC40 | Melihat Laporan Pendapatan | Admin | Melihat ringkasan dan transaksi pendapatan berdasarkan periode/filter. | Admin login. | 1. Admin membuka halaman pendapatan.<br/>2. Sistem memuat ringkasan laporan.<br/>3. Admin meninjau metrik dan transaksi. | 1. Data gagal dimuat: sistem menampilkan error. |
| UC41 | Mengunduh Laporan XLSX | Admin | Mengekspor laporan pendapatan ke format XLSX. | Admin berada di laporan pendapatan. | 1. Admin meminta ekspor.<br/>2. Sistem menghasilkan file XLSX.<br/>3. Browser mengunduh file. | 1. Parameter tidak valid atau gagal generate: API mengembalikan error. |
| UC42 | Melihat Jejak Keamanan | Admin | Melihat audit/security events seperti login gagal, aksi admin, dan pembatasan laju. | Admin login; migrasi security events tersedia. | 1. Admin membuka halaman keamanan.<br/>2. Sistem memuat security events terbaru.<br/>3. Admin meninjau detail peristiwa. | 1. Tabel/migrasi belum tersedia: sistem menampilkan pesan. |

## Catatan Validasi & Perbedaan Kode

- FAQ publik tidak ditemukan sebagai halaman/fitur terpisah; prompt meminta FAQ tetapi kode hanya memiliki halaman CS, Syarat, dan Kebijakan Pembatalan.
- UC19 Mengunduh Voucher: endpoint /api/voucher/[bookingId] ada, namun tombol UI unduh voucher tidak ditemukan di BookingCard/riwayat/pembayaran selesai.
- UC32 Mengelola Stok per Tanggal: aksi backend dan migrasi inventori ada, tetapi tidak ada halaman/navigasi admin stok.
- UC35/UC36: aksi fulfillment/voucher/refund ada sebagian di backend, tetapi UI OrderManager saat ini belum menyediakan alur lengkap tersebut.
- Peran yang ditemukan di kode/migrasi: user dan admin (0018_roles_admin_only.sql). Tidak ada superadmin aktif.

## Catatan Ekspor CLI

- Ekspor PNG/SVG otomatis tidak dijalankan oleh skrip ini kecuali draw.io CLI tersedia di mesin.
