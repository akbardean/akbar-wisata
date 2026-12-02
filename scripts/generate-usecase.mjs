#!/usr/bin/env node
/**
 * Generate Use Case Diagram (draw.io) for Akbar Wisata.
 * Data use case disimpan di objek DATA di bawah agar mudah diubah.
 *
 * Usage: node scripts/generate-usecase.mjs
 * Output: laporan/diagram/use-case-akbar-wisata.drawio
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "laporan", "diagram");
const OUT_FILE = path.join(OUT_DIR, "use-case-akbar-wisata.drawio");

const TODAY_ID = "1 Mei 2026"; // Tanggal Indonesia, sesuai konteks pembuatan

/** @type {const} */
const DATA = {
  title: "Use Case Diagram Akbar Wisata",
  date: TODAY_ID,
  system: "Sistem Website Akbar Wisata",
  actors: [
    { id: "A_GUEST", name: "Guest", side: "left", note: "Pengunjung belum login" },
    { id: "A_USER", name: "User", side: "left", note: "Pelanggan terautentikasi; mewarisi Guest" },
    { id: "A_ADMIN", name: "Admin", side: "right", note: "Pengelola dengan role admin" },
  ],
  // generalizations: [child, parent]
  generalizations: [{ from: "A_USER", to: "A_GUEST" }],
  groups: [
    { id: "G_PUBLIC", name: "Akses Publik" },
    { id: "G_BOOKING", name: "Pemesanan dan Pembayaran" },
    { id: "G_ACCOUNT", name: "Akun" },
    { id: "G_ADMIN", name: "Administrasi" },
  ],
  useCases: [
    // ===== Akses Publik (Guest) =====
    {
      id: "UC01",
      name: "Melihat Beranda",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Melihat halaman utama berisi destinasi, paket unggulan, dan pencarian cepat.",
      pre: "Pengunjung mengakses situs.",
      main: ["Buka halaman beranda.", "Sistem menampilkan konten beranda dan navigasi.", "Pengguna dapat memilih menu pencarian atau detail."],
      alt: ["Jika data gagal dimuat, sistem menampilkan fallback/skeleton."],
      routes: ["/"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC02",
      name: "Mencari dan Memfilter Bus/Hotel/Paket Tour",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Mencari dan memfilter daftar bus, hotel, atau paket tour berdasarkan kriteria.",
      pre: "Halaman daftar tersedia.",
      main: ["Pengguna membuka halaman bus/hotel/tour.", "Pengguna memasukkan filter/pencarian.", "Sistem menampilkan hasil yang sesuai."],
      alt: ["Jika tidak ada hasil, sistem menampilkan status kosong."],
      routes: ["/bus", "/hotel", "/tour"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC03",
      name: "Melihat Detail Bus/Hotel/Paket Tour",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Melihat detail layanan termasuk informasi terminal bus dan titik/jam penjemputan tour.",
      pre: "Item dipilih dari daftar atau URL langsung.",
      main: ["Pengguna membuka halaman detail.", "Sistem menampilkan informasi layanan, harga, dan detail relevan.", "Untuk bus, sistem menampilkan terminal naik/turun; untuk tour, informasi penjemputan."],
      alt: ["Jika item tidak ditemukan, sistem menampilkan not found."],
      routes: ["/bus/[id]", "/hotel/[id]", "/tour/[slug]"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC04",
      name: "Membaca Syarat dan Kebijakan",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Membaca halaman syarat dan ketentuan serta kebijakan pembatalan.",
      pre: "Halaman legal tersedia.",
      main: ["Pengguna membuka halaman syarat atau kebijakan.", "Sistem menampilkan konten legal.", "Pengguna dapat kembali ke alur pemesanan."],
      alt: ["Konten diambil dari sumber legal yang dikonfigurasi."],
      routes: ["/syarat-ketentuan", "/kebijakan-pembatalan"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC05",
      name: "Mengirim Pesan ke Customer Service",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Mengirim pesan dukungan melalui formulir CS; pengguna login dapat dikaitkan ke akun.",
      pre: "Form CS dapat diakses.",
      main: ["Pengguna mengisi nama, email, subjek, telepon, dan pesan.", "Sistem memvalidasi input dan honeypot/rate limit.", "Sistem menyimpan pesan CS dan menampilkan konfirmasi."],
      alt: ["Jika terlalu cepat mengirim, sistem menolak sementara.", "Jika database belum lengkap, sistem menampilkan pesan error aman."],
      routes: ["/cs"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC06",
      name: "Mendaftar Akun",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Membuat akun baru dengan nama, email, nomor HP, dan password.",
      pre: "Pengguna belum memiliki akun.",
      main: ["Pengguna mengisi formulir daftar.", "Sistem memvalidasi data dan membuat akun Supabase Auth.", "Sistem mengarahkan ke verifikasi telepon atau login sesuai status sesi."],
      alt: ["Email sudah terdaftar: sistem menampilkan error.", "Rate limit pendaftaran: sistem menolak sementara."],
      routes: ["/register"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC07",
      name: "Login",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Masuk menggunakan email/password atau Google OAuth.",
      pre: "Pengguna memiliki akun atau akun Google.",
      main: ["Pengguna memasukkan kredensial atau memilih Google.", "Sistem mengautentikasi dan memuat sesi.", "Jika nomor belum terverifikasi, sistem mengarahkan ke verifikasi telepon; jika sudah, ke tujuan."],
      alt: ["Kredensial salah: pesan error generik.", "OAuth gagal: kembali ke login dengan error."],
      routes: ["/login", "/auth/callback"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC08",
      name: "Memilih Pesan (Diarahkan ke Login)",
      group: "G_PUBLIC",
      actors: ["A_GUEST"],
      desc: "Saat guest mencoba memesan, sistem mengarahkan ke halaman login dengan redirect tujuan.",
      pre: "Guest membuka halaman booking.",
      main: ["Guest mengakses /booking/*.", "Sistem mendeteksi belum login.", "Sistem redirect ke /login?redirectTo=..."],
      alt: ["Setelah login, pengguna diarahkan kembali ke tujuan."],
      routes: ["/booking/bus/[id]", "/booking/hotel/[id]", "/booking/tour/[id]", "proxy.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },

    // ===== Pemesanan dan Pembayaran (User) =====
    {
      id: "UC09",
      name: "Memesan Tiket Bus",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Membuat pesanan bus dengan tanggal, kursi, data penumpang, dan persetujuan syarat.",
      pre: "User login dan nomor telepon terverifikasi.",
      main: ["User memilih tanggal dan kursi.", "User mengisi data penumpang.", "User menyetujui syarat dan mengirim pesanan.", "Sistem membuat booking melalui RPC aman dan mengarahkan ke pembayaran."],
      alt: ["Nomor belum terverifikasi: pemesanan ditolak.", "Kursi/tanggal tidak tersedia: sistem menolak."],
      routes: ["/booking/bus/[id]", "components/booking/BusBookingForm.tsx", "lib/actions/booking.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC10",
      name: "Memilih Kursi",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Memilih kursi bus yang tersedia untuk tanggal keberangkatan.",
      pre: "User berada di form pemesanan bus.",
      main: ["Sistem menampilkan ketersediaan kursi.", "User memilih kursi.", "Sistem memperbarui ringkasan dan validasi."],
      alt: ["Kursi sudah terisi: tidak dapat dipilih."],
      routes: ["components/booking/BusSeatPicker.tsx"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC11",
      name: "Memesan Kamar Hotel",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Membuat pesanan kamar hotel dengan tanggal menginap, kamar, dan jumlah tamu.",
      pre: "User login dan nomor telepon terverifikasi.",
      main: ["User memilih tanggal check-in/out dan kamar.", "Sistem mengecek ketersediaan kamar per malam.", "User menyetujui syarat dan membuat pesanan.", "Sistem membuat booking dan mengarahkan ke pembayaran."],
      alt: ["Tanggal/kamar tidak tersedia: sistem menolak.", "Nomor belum terverifikasi: ditolak."],
      routes: ["/booking/hotel/[id]", "components/booking/HotelBookingForm.tsx"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC12",
      name: "Memesan Paket Tour",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Membuat pesanan paket tour dengan tanggal, peserta, dan titik/jam penjemputan.",
      pre: "User login dan nomor telepon terverifikasi.",
      main: ["User memilih tanggal dan jumlah peserta.", "User mengisi titik dan jam penjemputan.", "User menyetujui syarat dan membuat pesanan.", "Sistem membuat booking dan mengarahkan ke pembayaran."],
      alt: ["Titik/jam jemput tidak lengkap: form tidak dapat dikirim.", "Nomor belum terverifikasi: ditolak."],
      routes: ["/booking/tour/[id]", "components/booking/TourBookingForm.tsx"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC13",
      name: "Memilih Titik dan Jam Jemput",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Mengisi alamat, kota, catatan, koordinat opsional, dan jam jemput tour.",
      pre: "User berada di form pemesanan tour.",
      main: ["User mengisi data titik penjemputan.", "User memilih jam jemput yang tersedia.", "Sistem memvalidasi data jemput."],
      alt: ["Data jemput tidak valid: sistem menampilkan error."],
      routes: ["components/tour/PickupPointForm.tsx", "lib/validations/booking.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC14",
      name: "Menyetujui Syarat dan Ketentuan",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Menyetujui syarat dan ketentuan sebelum pemesanan dapat dikirim.",
      pre: "User mengisi form pemesanan.",
      main: ["User mencentang persetujuan syarat.", "Sistem mengaktifkan tombol buat pesanan bila syarat lain terpenuhi.", "Nilai persetujuan dikirim dalam payload booking."],
      alt: ["Belum disetujui: tombol submit nonaktif."],
      routes: ["components/booking/TermsAgreement.tsx"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC15",
      name: "Menerapkan Kode Promo",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Menerapkan kode promo untuk mendapatkan potongan harga saat pemesanan.",
      pre: "User berada di form pemesanan dan memiliki kode promo.",
      main: ["User memasukkan kode promo.", "Sistem memvalidasi promo melalui server action/RPC.", "Jika valid, ringkasan harga diperbarui."],
      alt: ["Promo tidak valid/habis/tidak berlaku: sistem menampilkan pesan."],
      routes: ["components/booking/PromoCodeInput.tsx", "lib/actions/booking.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC16",
      name: "Membayar Pesanan via Midtrans",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Membayar pesanan melalui Midtrans Snap dari halaman pembayaran atau riwayat.",
      pre: "Booking pending dan belum kedaluwarsa.",
      main: ["User membuka halaman pembayaran.", "Sistem membuat/memakai token Snap.", "User menyelesaikan pembayaran di Midtrans.", "Sistem menyinkronkan status pembayaran."],
      alt: ["Pembayaran kedaluwarsa/gagal: sistem menampilkan status.", "Midtrans belum dikonfigurasi: sistem menampilkan pesan."],
      routes: ["/pembayaran/[bookingId]", "/api/payment/create", "/api/payment/status", "/api/payment/notification"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC17",
      name: "Melihat Riwayat Pesanan",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Melihat daftar pesanan aktif dan dibatalkan beserta status pembayaran/pemenuhan.",
      pre: "User login.",
      main: ["User membuka halaman riwayat.", "Sistem memuat booking milik user.", "Sistem menampilkan status, detail, dan aksi yang tersedia."],
      alt: ["Belum ada pesanan: sistem menampilkan empty state."],
      routes: ["/riwayat"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC18",
      name: "Membatalkan Pesanan Belum Dibayar",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Membatalkan pesanan pending yang belum dibayar dari riwayat.",
      pre: "Booking berstatus pending dan belum dibayar.",
      main: ["User menekan batalkan pada booking.", "Sistem memanggil RPC cancel_own_booking.", "Status pesanan diperbarui dan stok/promo disesuaikan oleh server."],
      alt: ["Booking tidak memenuhi syarat: pembatalan ditolak."],
      routes: ["components/booking/BookingCard.tsx", "lib/actions/booking.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC19",
      name: "Mengunduh Voucher",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Mengunduh voucher pesanan yang sudah terkonfirmasi melalui signed URL.",
      pre: "Pesanan terkonfirmasi dan voucher tersedia.",
      main: ["User meminta unduhan voucher.", "Sistem memverifikasi kepemilikan dan status.", "Sistem mengarahkan ke signed URL voucher."],
      alt: ["Voucher belum tersedia: sistem menampilkan error."],
      routes: ["/api/voucher/[bookingId]", "lib/voucher.ts"],
      planned: true,
      plannedNote: "Endpoint/API ada, tetapi tombol/UI unduh voucher belum ditemukan di komponen riwayat/pembayaran.",
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC20",
      name: "Memberi Ulasan",
      group: "G_BOOKING",
      actors: ["A_USER"],
      desc: "Memberi rating dan komentar untuk pesanan yang sudah selesai dan dibayar.",
      pre: "Booking selesai/dikonfirmasi sesuai aturan dan belum pernah diulas.",
      main: ["User membuka aksi ulasan di riwayat.", "User mengisi rating dan komentar.", "Sistem menyimpan ulasan."],
      alt: ["Pesanan belum memenuhi syarat atau sudah diulas: ditolak."],
      routes: ["components/booking/ReviewButton.tsx", "lib/actions/reviews.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },

    // ===== Akun (User) =====
    {
      id: "UC21",
      name: "Logout",
      group: "G_ACCOUNT",
      actors: ["A_USER"],
      desc: "Keluar dari sesi pengguna.",
      pre: "User sedang login.",
      main: ["User memilih keluar.", "Sistem mengakhiri sesi Supabase.", "Sistem mengarahkan ke beranda."],
      alt: ["Jika sesi sudah tidak ada, pengguna tetap diarahkan keluar."],
      routes: ["lib/actions/auth.ts", "components/layout/UserMenu.tsx"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC22",
      name: "Verifikasi Nomor Telepon (OTP)",
      group: "G_ACCOUNT",
      actors: ["A_USER"],
      desc: "Memverifikasi nomor telepon dengan OTP sebelum dapat melakukan pemesanan.",
      pre: "User login.",
      main: ["User memasukkan nomor telepon.", "Sistem mengirim OTP.", "User memasukkan kode OTP.", "Sistem menandai nomor terverifikasi."],
      alt: ["OTP salah/kedaluwarsa/terlalu banyak percobaan: sistem menolak."],
      routes: ["/verifikasi-telepon", "components/auth/PhoneVerification.tsx", "lib/actions/phone-verification.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC23",
      name: "Mengelola Profil",
      group: "G_ACCOUNT",
      actors: ["A_USER"],
      desc: "Mengubah nama, nomor telepon, avatar, dan kata sandi.",
      pre: "User login.",
      main: ["User membuka halaman profil.", "User memperbarui data profil atau password.", "Sistem memvalidasi dan menyimpan perubahan."],
      alt: ["Password saat ini salah atau data tidak valid: sistem menampilkan error."],
      routes: ["/profile", "components/profile/ProfileForm.tsx", "lib/actions/auth.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC24",
      name: "Melihat Balasan Pesan CS",
      group: "G_ACCOUNT",
      actors: ["A_USER"],
      desc: "Melihat pesan CS yang pernah dikirim beserta balasan admin.",
      pre: "User login dan pernah mengirim pesan CS.",
      main: ["User membuka halaman CS.", "Sistem memuat pesan milik user.", "Sistem menampilkan status dan balasan admin jika ada."],
      alt: ["Belum ada pesan: bagian pesan saya tidak ditampilkan/kosong."],
      routes: ["/cs", "components/cs/MyMessages.tsx"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },

    // ===== Administrasi (Admin) =====
    {
      id: "UC25",
      name: "Login Admin",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Masuk ke area admin; akses dibatasi oleh pemeriksaan role admin.",
      pre: "Akun memiliki role admin.",
      main: ["Admin login melalui halaman login.", "Sistem memeriksa role admin.", "Admin diarahkan ke dashboard admin."],
      alt: ["Bukan admin: akses admin ditolak/ditampilkan forbidden."],
      routes: ["/login", "/admin/layout.tsx", "lib/admin/require-admin.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC26",
      name: "Mengelola Destinasi",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Membuat, mengubah, mengaktifkan/nonaktifkan, dan menghapus destinasi.",
      pre: "Admin login.",
      main: ["Admin membuka halaman destinasi.", "Admin menambah atau mengedit destinasi.", "Sistem menyimpan perubahan dan mencatat log admin."],
      alt: ["Validasi gagal atau hapus ditolak: sistem menampilkan error."],
      routes: ["/admin/tour/destinasi", "/admin/destinasi", "lib/actions/admin/catalog.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC27",
      name: "Mengelola Hotel dan Kamar",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengelola data hotel dan kamar, termasuk status aktif dan penghapusan aman.",
      pre: "Admin login.",
      main: ["Admin membuka manajemen hotel.", "Admin menyimpan hotel/kamar.", "Sistem memvalidasi dan memperbarui katalog."],
      alt: ["Hotel/kamar yang pernah dipesan tidak dapat dihapus sembarangan."],
      routes: ["/admin/hotel", "lib/actions/admin/catalog.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC28",
      name: "Mengelola Paket Tour",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengelola paket tour, itinerary, fasilitas include/exclude, dan status aktif.",
      pre: "Admin login.",
      main: ["Admin membuka manajemen tour.", "Admin menyimpan paket tour.", "Sistem memvalidasi slug/data dan memperbarui katalog."],
      alt: ["Slug duplikat atau tour pernah dipesan: ditolak sesuai aturan."],
      routes: ["/admin/tour", "lib/actions/admin/catalog.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC29",
      name: "Mengelola Bus dan PO",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengelola perusahaan otobus dan jadwal bus.",
      pre: "Admin login.",
      main: ["Admin membuka manajemen bus.", "Admin menyimpan PO atau jadwal bus.", "Sistem memvalidasi dan memperbarui data."],
      alt: ["Data yang masih direferensikan pesanan tidak dapat dihapus."],
      routes: ["/admin/bus", "lib/actions/admin/catalog.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC30",
      name: "Mengelola Terminal",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengelola data terminal naik/turun bus.",
      pre: "Admin login.",
      main: ["Admin membuka manajemen terminal.", "Admin menambah/mengubah/menghapus terminal.", "Sistem menyimpan perubahan."],
      alt: ["Validasi gagal: sistem menampilkan error."],
      routes: ["/admin/terminal", "lib/actions/admin/terminals.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC31",
      name: "Mengelola Diskon",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengelola kode/promo diskon, periode, kuota, dan status aktif.",
      pre: "Admin login.",
      main: ["Admin membuka manajemen diskon.", "Admin menyimpan diskon.", "Sistem memvalidasi dan memperbarui diskon."],
      alt: ["Kode promo duplikat: ditolak."],
      routes: ["/admin/diskon", "lib/actions/admin/discounts.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC32",
      name: "Mengelola Stok per Tanggal",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengelola inventori bus/kamar per tanggal (buka/tutup/kuota/harga).",
      pre: "Admin login.",
      main: ["Admin memilih item dan rentang tanggal.", "Admin mengatur ketersediaan/kuota.", "Sistem menyimpan inventori."],
      alt: ["Rentang terlalu besar atau kuota tidak valid: ditolak."],
      routes: ["lib/actions/admin/inventory.ts", "supabase/migrations/0013_inventory.sql"],
      planned: true,
      plannedNote: "Aksi backend/RPC inventori ada, tetapi halaman admin stok belum ditemukan di navigasi/rute app/admin.",
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC33",
      name: "Melihat dan Memproses Pesanan",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Melihat daftar pesanan, memfilter, dan memproses status/aksi operasional.",
      pre: "Admin login.",
      main: ["Admin membuka halaman pesanan.", "Sistem menampilkan daftar pesanan dan filter.", "Admin melakukan aksi pemrosesan yang tersedia."],
      alt: ["Perubahan status tidak valid ditolak server-side."],
      routes: ["/admin/pesanan", "components/admin/OrderManager.tsx", "lib/actions/admin/bookings.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC34",
      name: "Mengubah Status Pesanan",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengubah status pesanan dengan validasi pembayaran di server.",
      pre: "Admin membuka detail/daftar pesanan.",
      main: ["Admin memilih status baru.", "Sistem memvalidasi status dan payment_status.", "Sistem menyimpan status dan mencatat log."],
      alt: ["Konfirmasi/selesai tanpa pembayaran: ditolak."],
      routes: ["lib/actions/admin/bookings.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC35",
      name: "Mengunggah/Generate Voucher",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Menghasilkan atau mengunggah voucher untuk pesanan terkonfirmasi.",
      pre: "Pesanan memenuhi syarat voucher.",
      main: ["Admin memilih generate atau upload voucher.", "Sistem menyimpan file/metadata voucher.", "Voucher tersedia untuk alur unduh aman."],
      alt: ["Pesanan tidak valid atau file tidak sesuai: ditolak."],
      routes: ["lib/actions/admin/fulfillment.ts", "lib/voucher.ts"],
      planned: true,
      plannedNote: "Aksi backend ada, tetapi UI OrderManager saat ini belum memanggil aksi fulfillment/voucher ini.",
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC36",
      name: "Memproses Refund",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Memproses refund pesanan yang dibatalkan/gagal sesuai kebijakan.",
      pre: "Pesanan memiliki status refund yang sesuai.",
      main: ["Admin meninjau permintaan refund.", "Admin memproses refund melalui Midtrans atau manual.", "Sistem memperbarui status refund."],
      alt: ["Refund tidak didukung atau data tidak valid: ditolak."],
      routes: ["supabase/migrations/0014_refunds.sql"],
      planned: true,
      plannedNote: "Kolom/refund flow ada di migrasi/rencana, tetapi action/UI admin proses refund belum ditemukan di lib/actions/admin saat ini.",
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC37",
      name: "Membalas Pesan CS",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Membaca, membalas, mengubah status, atau menghapus pesan customer service.",
      pre: "Admin login.",
      main: ["Admin membuka pesan CS.", "Admin menulis balasan atau mengubah status.", "Sistem menyimpan pembaruan dan merevalidasi halaman."],
      alt: ["Status tidak valid atau pesan gagal disimpan: error."],
      routes: ["/admin/pesan-cs", "lib/actions/admin/cs-messages.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC38",
      name: "Moderasi Ulasan",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Menampilkan/menyembunyikan atau menghapus ulasan pengguna.",
      pre: "Admin login.",
      main: ["Admin membuka daftar ulasan.", "Admin mengubah visibilitas atau menghapus ulasan.", "Sistem menyimpan perubahan."],
      alt: ["Operasi gagal: sistem menampilkan error."],
      routes: ["/admin/ulasan", "lib/actions/admin/reviews.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC39",
      name: "Mengelola Pengguna dan Role",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Melihat pengguna dan mengubah role antara user dan admin dengan pengaman server.",
      pre: "Admin login.",
      main: ["Admin membuka daftar pengguna.", "Admin mengubah role pengguna.", "Sistem memvalidasi role, admin terakhir, dan mencatat log."],
      alt: ["Admin terakhir tidak bisa menurunkan dirinya sendiri."],
      routes: ["/admin/pengguna", "lib/actions/admin/users.ts"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC40",
      name: "Melihat Laporan Pendapatan",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Melihat ringkasan dan transaksi pendapatan berdasarkan periode/filter.",
      pre: "Admin login.",
      main: ["Admin membuka halaman pendapatan.", "Sistem memuat ringkasan laporan.", "Admin meninjau metrik dan transaksi."],
      alt: ["Data gagal dimuat: sistem menampilkan error."],
      routes: ["/admin/pendapatan", "components/admin/RevenueReport.tsx"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
    {
      id: "UC41",
      name: "Mengunduh Laporan XLSX",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Mengekspor laporan pendapatan ke format XLSX.",
      pre: "Admin berada di laporan pendapatan.",
      main: ["Admin meminta ekspor.", "Sistem menghasilkan file XLSX.", "Browser mengunduh file."],
      alt: ["Parameter tidak valid atau gagal generate: API mengembalikan error."],
      routes: ["/api/admin/revenue/export", "lib/server/revenue-export.ts"],
      planned: false,
      pages: ["lengkap", "aktor"],
    },
    {
      id: "UC42",
      name: "Melihat Jejak Keamanan",
      group: "G_ADMIN",
      actors: ["A_ADMIN"],
      desc: "Melihat audit/security events seperti login gagal, aksi admin, dan pembatasan laju.",
      pre: "Admin login; migrasi security events tersedia.",
      main: ["Admin membuka halaman keamanan.", "Sistem memuat security events terbaru.", "Admin meninjau detail peristiwa."],
      alt: ["Tabel/migrasi belum tersedia: sistem menampilkan pesan."],
      routes: ["/admin/keamanan"],
      planned: false,
      pages: ["ringkas", "lengkap", "aktor"],
    },
  ],
  relations: [
    // includes (dashed arrow from base to included)
    { type: "include", from: "UC09", to: "UC10" },
    { type: "include", from: "UC09", to: "UC14" },
    { type: "include", from: "UC11", to: "UC14" },
    { type: "include", from: "UC12", to: "UC13" },
    { type: "include", from: "UC12", to: "UC14" },
    // extends (dashed arrow from extension to base)
    { type: "extend", from: "UC15", to: "UC09" },
    { type: "extend", from: "UC15", to: "UC11" },
    { type: "extend", from: "UC15", to: "UC12" },
    { type: "extend", from: "UC34", to: "UC33" },
    { type: "extend", from: "UC35", to: "UC33" },
    { type: "extend", from: "UC36", to: "UC33" },
    { type: "extend", from: "UC41", to: "UC40" },
  ],
  notes: [
    "FAQ publik tidak ditemukan sebagai halaman/fitur terpisah; prompt meminta FAQ tetapi kode hanya memiliki halaman CS, Syarat, dan Kebijakan Pembatalan.",
    "UC19 Mengunduh Voucher: endpoint /api/voucher/[bookingId] ada, namun tombol UI unduh voucher tidak ditemukan di BookingCard/riwayat/pembayaran selesai.",
    "UC32 Mengelola Stok per Tanggal: aksi backend dan migrasi inventori ada, tetapi tidak ada halaman/navigasi admin stok.",
    "UC35/UC36: aksi fulfillment/voucher/refund ada sebagian di backend, tetapi UI OrderManager saat ini belum menyediakan alur lengkap tersebut.",
    "Peran yang ditemukan di kode/migrasi: user dan admin (0018_roles_admin_only.sql). Tidak ada superadmin aktif.",
  ],
};


// -------------------- generator --------------------

function esc(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\n/g, "&#xa;");
}

function uid(prefix, n) {
  return `${prefix}_${n}`;
}

function cell({ id, value = "", style = "", vertex = false, edge = false, parent, source, target, x = 0, y = 0, w = 120, h = 60, points = [], extra = "" }) {
  parent = parent || globalThis.__MX_PARENT || "1";
  const attrs = [`id="${esc(id)}"`];
  if (value) attrs.push(`value="${esc(value)}"`);
  attrs.push(`style="${esc(style)}"`);
  if (vertex) attrs.push(`vertex="1"`);
  if (edge) attrs.push(`edge="1"`);
  attrs.push(`parent="${esc(parent)}"`);
  if (source) attrs.push(`source="${esc(source)}"`);
  if (target) attrs.push(`target="${esc(target)}"`);
  if (extra) attrs.push(extra);
  const geom = vertex
    ? `<mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry" />`
    : edge
      ? `<mxGeometry relative="1" as="geometry">${points.length ? `<Array as="points">${points.map(p => `<mxPoint x="${p.x}" y="${p.y}" />`).join("")}</Array>` : ""}</mxGeometry>`
      : `<mxGeometry as="geometry" />`;
  return `<mxCell ${attrs.join(" ")}>${geom}</mxCell>`;
}

function actorCell(id, name, x, y, planned = false) {
  const style = `shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor=#ffffff;strokeColor=${planned ? "#94a3b8" : "#14532D"};fontColor=${planned ? "#64748b" : "#1f2937"};fontSize=13;fontStyle=1;`;
  return cell({ id, value: name, style, vertex: true, x, y, w: 40, h: 80 });
}

function ucCell(id, name, x, y, planned = false) {
  const style = `ellipse;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=${planned ? "#94a3b8" : "#14532D"};fontColor=${planned ? "#64748b" : "#14532D"};fontSize=12;dashed=${planned ? 1 : 0};`;
  return cell({ id, value: name, style, vertex: true, x, y, w: 220, h: 56 });
}

function boundaryCell(id, name, x, y, w, h) {
  const style = "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#14532D;strokeWidth=2;fontSize=18;fontStyle=1;fontColor=#14532D;verticalAlign=top;spacingTop=10;";
  return cell({ id, value: name, style, vertex: true, x, y, w, h });
}

function groupCell(id, name, x, y, w, h) {
  const style = "rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#86efac;strokeWidth=1;fontSize=13;fontStyle=1;fontColor=#166534;verticalAlign=top;spacingTop=8;arcSize=6;";
  return cell({ id, value: name, style, vertex: true, x, y, w, h });
}

function assocEdge(id, source, target) {
  return cell({ id, style: "endArrow=none;html=1;strokeColor=#334155;strokeWidth=1.2;", edge: true, source, target });
}

function genEdge(id, source, target) {
  return cell({ id, style: "endArrow=block;endFill=0;html=1;strokeColor=#334155;strokeWidth=1.4;", edge: true, source, target });
}

function relEdge(id, source, target, type) {
  const label = type === "include" ? "<<include>>" : "<<extend>>";
  const style = `dashed=1;endArrow=open;endFill=0;html=1;strokeColor=#475569;fontColor=#475569;fontSize=11;labelBackgroundColor=#ffffff;`;
  return cell({ id, value: label, style, edge: true, source, target });
}

function legendCell(id, x, y) {
  const value = [
    "<b>Legenda Notasi</b>",
    "Aktor: figur UML",
    "Use Case: elips (putus-putus abu-abu = rencana/UI belum terhubung)",
    "Asosiasi: garis lurus tanpa panah",
    "<<include>>: panah putus-putus ke use case yang disertakan",
    "<<extend>>: panah putus-putus dari use case tambahan ke use case dasar",
    "Generalisasi: panah segitiga kosong (User mewarisi Guest)",
    "Batas sistem: persegi panjang hijau tua",
  ].join("<br/>");
  const style = "rounded=1;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#14532D;fontSize=11;fontColor=#1f2937;align=left;verticalAlign=top;spacing=10;";
  return cell({ id, value, style, vertex: true, x, y, w: 420, h: 170 });
}

function titleCell(id, text, x, y, w = 900) {
  return cell({ id, value: text, style: "text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=24;fontStyle=1;fontColor=#14532D;", vertex: true, x, y, w, h: 40 });
}

function subtitleCell(id, text, x, y, w = 900) {
  return cell({ id, value: text, style: "text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=12;fontColor=#475569;", vertex: true, x, y, w, h: 24 });
}

function buildModel(pageName, pageKind) {
  const pfx = pageKind;
  globalThis.__MX_PARENT = `${pfx}_1`;
  const cells = [
    `<mxCell id="${pfx}_0" />`,
    `<mxCell id="${pfx}_1" parent="${pfx}_0" />`,
  ];
  const idMap = new Map(); // logical -> cell id
  let n = 2;
  const nextId = (k) => uid(`${pfx}_${k}`, n++);

  const pageUCs = DATA.useCases.filter((u) => u.pages.includes(pageKind));
  const byGroup = new Map(DATA.groups.map((g) => [g.id, []]));
  for (const uc of pageUCs) byGroup.get(uc.group)?.push(uc);

  // Layout constants
  const margin = 40;
  const boundaryX = 220;
  const boundaryY = 90;
  const boundaryW = pageKind === "aktor" ? 1200 : 980;
  const groupW = boundaryW - 80;
  const ucW = 220;
  const ucH = 56;
  const ucGapX = 30;
  const ucGapY = 18;
  const cols = 3;
  const groupPadTop = 46;
  const groupPadBottom = 20;

  // Compute group heights
  const groupLayouts = [];
  let cursorY = boundaryY + 70;
  for (const g of DATA.groups) {
    const items = byGroup.get(g.id) || [];
    if (items.length === 0) continue;
    const rows = Math.ceil(items.length / cols);
    const h = groupPadTop + rows * ucH + Math.max(0, rows - 1) * ucGapY + groupPadBottom;
    groupLayouts.push({ ...g, items, x: boundaryX + 40, y: cursorY, w: groupW, h });
    cursorY += h + 24;
  }
  const boundaryH = Math.max(520, cursorY - boundaryY + 30);

  // Title
  const title = pageKind === "ringkas" ? `${DATA.title} - Ringkas` : pageKind === "lengkap" ? `${DATA.title} - Lengkap` : `${DATA.title} - Per Aktor`;
  cells.push(titleCell(nextId("t"), title, margin, 20, 1200));
  cells.push(subtitleCell(nextId("st"), `Tanggal: ${DATA.date} | Sistem: ${DATA.system} | Dibuat dari analisis kode app/components/lib/proxy/supabase`, margin, 54, 1400));

  // Boundary
  const boundaryId = nextId("b");
  cells.push(boundaryCell(boundaryId, DATA.system, boundaryX, boundaryY, boundaryW, boundaryH));

  // Groups and use cases
  for (const g of groupLayouts) {
    const gid = nextId("g");
    cells.push(groupCell(gid, g.name, g.x, g.y, g.w, g.h));
    g.items.forEach((uc, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const x = g.x + 24 + col * (ucW + ucGapX);
      const y = g.y + groupPadTop + row * (ucH + ucGapY);
      const cid = nextId("uc");
      idMap.set(uc.id, cid);
      cells.push(ucCell(cid, uc.planned ? `${uc.name}\n(rencana)` : uc.name, x, y, uc.planned));
    });
  }

  // Actors
  const actorIds = new Map();
  const leftActors = DATA.actors.filter((a) => a.side === "left");
  const rightActors = DATA.actors.filter((a) => a.side === "right");
  leftActors.forEach((a, i) => {
    const id = nextId("act");
    actorIds.set(a.id, id);
    cells.push(actorCell(id, a.name, 70, 180 + i * 170));
  });
  rightActors.forEach((a, i) => {
    const id = nextId("act");
    actorIds.set(a.id, id);
    cells.push(actorCell(id, a.name, boundaryX + boundaryW + 70, 240 + i * 170));
  });

  // Generalization
  for (const g of DATA.generalizations) {
    const from = actorIds.get(g.from);
    const to = actorIds.get(g.to);
    if (from && to) cells.push(genEdge(nextId("gen"), from, to));
  }

  // Associations
  for (const uc of pageUCs) {
    const ucId = idMap.get(uc.id);
    if (!ucId) continue;
    for (const aid of uc.actors) {
      const actorId = actorIds.get(aid);
      if (actorId) cells.push(assocEdge(nextId("as"), actorId, ucId));
    }
  }

  // Relations include/extend only when both endpoints visible
  for (const rel of DATA.relations) {
    const s = idMap.get(rel.from);
    const t = idMap.get(rel.to);
    if (s && t) cells.push(relEdge(nextId("rel"), s, t, rel.type));
  }

  // Legend
  cells.push(legendCell(nextId("leg"), boundaryX + boundaryW - 460, boundaryY + boundaryH - 190));

  return { cells, boundaryH, boundaryW };
}


function diagramXml(name, cells) {
  const uidPage = `page-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const model = `<mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1600" pageHeight="900" math="0" shadow="0"><root>${cells.join("")}</root></mxGraphModel>`;
  return `<diagram id="${esc(uidPage)}" name="${esc(name)}">${model}</diagram>`;
}

function buildActorPage() {
  // One page, three mini sections vertically
  const pfx = 'aktor';
  globalThis.__MX_PARENT = `${pfx}_1`;
  const cells = [`<mxCell id="${pfx}_0" />`, `<mxCell id="${pfx}_1" parent="${pfx}_0" />`];
  let n = 2;
  const nextId = (k) => uid(`${pfx}_${k}`, n++);
  cells.push(titleCell(nextId("t"), `${DATA.title} - Per Aktor`, 40, 20, 1200));
  cells.push(subtitleCell(nextId("st"), `Tanggal: ${DATA.date} | Ringkasan use case per aktor`, 40, 54, 1200));

  const sections = [
    { actor: "A_GUEST", title: "Aktor: Guest", x: 40, y: 100 },
    { actor: "A_USER", title: "Aktor: User (mewarisi Guest)", x: 40, y: 520 },
    { actor: "A_ADMIN", title: "Aktor: Admin", x: 40, y: 940 },
  ];

  for (const sec of sections) {
    const actor = DATA.actors.find(a => a.id === sec.actor);
    const ucs = DATA.useCases.filter(u => u.pages.includes("aktor") && (u.actors.includes(sec.actor) || (sec.actor === "A_USER" && u.actors.includes("A_GUEST"))));
    const cols = 4;
    const ucW = 210, ucH = 52, gapX = 20, gapY = 14;
    const rows = Math.max(1, Math.ceil(ucs.length / cols));
    const boxW = 1380;
    const boxH = 70 + rows * ucH + (rows - 1) * gapY + 30;
    cells.push(boundaryCell(nextId("b"), sec.title, sec.x, sec.y, boxW, boxH));
    const aid = nextId("act");
    cells.push(actorCell(aid, actor.name, sec.x + 30, sec.y + 70));
    ucs.forEach((uc, idx) => {
      const r = Math.floor(idx / cols), c = idx % cols;
      const x = sec.x + 120 + c * (ucW + gapX);
      const y = sec.y + 60 + r * (ucH + gapY);
      const ucid = nextId("uc");
      cells.push(ucCell(ucid, uc.planned ? `${uc.name}\n(rencana)` : uc.name, x, y, uc.planned));
      cells.push(assocEdge(nextId("as"), aid, ucid));
    });
  }
  cells.push(legendCell(nextId("leg"), 980, 1320));
  return cells;
}

function buildXml() {
  const ringkas = buildModel("Ringkas", "ringkas");
  const lengkap = buildModel("Lengkap", "lengkap");
  const aktor = { cells: buildActorPage() };
  const diagrams = [
    diagramXml("Use Case Ringkas", ringkas.cells),
    diagramXml("Use Case Lengkap", lengkap.cells),
    diagramXml("Use Case per Aktor", aktor.cells),
  ].join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="generate-usecase.mjs" version="24.7.17" type="device">\n${diagrams}\n</mxfile>\n`;
}

function validateXml(xml) {
  const errors = [];
  // Unique IDs
  const ids = [...xml.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const seen = new Set();
  for (const id of ids) { if (seen.has(id)) errors.push(`Duplicate id: ${id}`); seen.add(id); }
  // Edge source/target exist
  const edgeRe = /<mxCell\b[^>]*\bedge="1"[^>]*>/g;
  for (const m of xml.matchAll(edgeRe)) {
    const tag = m[0];
    const src = /source="([^"]+)"/.exec(tag)?.[1];
    const tgt = /target="([^"]+)"/.exec(tag)?.[1];
    if (!src || !tgt) errors.push(`Edge missing source/target: ${tag.slice(0, 120)}`);
    if (src && !seen.has(src)) errors.push(`Edge source not found: ${src}`);
    if (tgt && !seen.has(tgt)) errors.push(`Edge target not found: ${tgt}`);
  }
  // Basic well-formedness check via PowerShell [xml] on Windows if available
  return { errors, idsCount: ids.length };
}

function generateReadme() {
  const rows = DATA.useCases.map((uc) => {
    const actors = uc.actors.map(a => DATA.actors.find(x => x.id === a)?.name || a).join(", ");
    return `| ${uc.id} | ${uc.name}${uc.planned ? " *(rencana)*" : ""} | ${actors} | ${uc.desc} | ${uc.pre} |`;
  }).join("\n");
  const mapping = DATA.useCases.map((uc) => `| ${uc.id} | ${uc.name} | ${uc.routes.map(r => `\`${r}\``).join(", ")} |`).join("\n");
  const details = DATA.useCases.map((uc) => {
    const actors = uc.actors.map(a => DATA.actors.find(x => x.id === a)?.name || a).join(", ");
    const main = uc.main.map((s, i) => `${i + 1}. ${s}`).join("<br/>");
    const alt = uc.alt.map((s, i) => `${i + 1}. ${s}`).join("<br/>");
    return `| ${uc.id} | ${uc.name}${uc.planned ? " *(rencana)*" : ""} | ${actors} | ${uc.desc} | ${uc.pre} | ${main} | ${alt} |`;
  }).join("\n");
  const notes = DATA.notes.map(n => `- ${n}`).join("\n");
  return `# Use Case Diagram Akbar Wisata

Tanggal: ${DATA.date}

## File

- Diagram draw.io: \`laporan/diagram/use-case-akbar-wisata.drawio\`
- Generator: \`scripts/generate-usecase.mjs\`
- Perintah regenerate: \`npm run usecase:generate\`

## Cara membuka

1. Buka https://app.diagrams.net
2. Pilih **File > Open from > Device**
3. Pilih file \`laporan/diagram/use-case-akbar-wisata.drawio\`
4. Gunakan tab halaman di bawah: **Use Case Ringkas**, **Use Case Lengkap**, **Use Case per Aktor**

## Cara ekspor

- PNG: **File > Export as > PNG** (atur Scale 2x, centang Border/Selection sesuai kebutuhan)
- SVG: **File > Export as > SVG**
- PDF: **File > Export as > PDF**

Jika draw.io Desktop/CLI terpasang, ekspor otomatis dapat dilakukan dengan:

\`\`\`bash
drawio -x -f png -s 2 -o laporan/diagram/use-case-akbar-wisata.png laporan/diagram/use-case-akbar-wisata.drawio
drawio -x -f svg -o laporan/diagram/use-case-akbar-wisata.svg laporan/diagram/use-case-akbar-wisata.drawio
\`\`\`

## Ringkasan Aktor

| Aktor | Deskripsi |
|---|---|
| Guest | Pengunjung belum login. Dapat melihat informasi publik, mengirim CS, daftar/login. Saat mencoba booking diarahkan ke login. |
| User | Pelanggan terautentikasi. Mewarisi kemampuan Guest dan dapat melakukan pemesanan, pembayaran, profil, riwayat, ulasan. |
| Admin | Pengelola dengan \`role = admin\`. Akses area admin dilindungi \`proxy.ts\`, layout admin, dan server action/RPC admin. |

## Tabel Use Case

| ID | Nama | Aktor | Deskripsi | Prasyarat |
|---|---|---|---|---|
${rows}

## Pemetaan Use Case ke Halaman/Rute

| ID | Nama | Rute/Komponen |
|---|---|---|
${mapping}

## Tabel Deskripsi Use Case (format laporan)

| ID | Nama | Aktor | Deskripsi | Prasyarat | Alur Utama | Alur Alternatif |
|---|---|---|---|---|---|---|
${details}

## Catatan Validasi & Perbedaan Kode

${notes}

## Catatan Ekspor CLI

- Ekspor PNG/SVG otomatis tidak dijalankan oleh skrip ini kecuali draw.io CLI tersedia di mesin.
`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const xml = buildXml();
  const { errors } = validateXml(xml);
  if (errors.length) {
    console.error("Validation errors:");
    for (const e of errors) console.error("-", e);
    process.exitCode = 1;
  }
  fs.writeFileSync(OUT_FILE, xml, "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "USECASE-README.md"), generateReadme(), "utf8");

  // Basic XML parse check via PowerShell on Windows
  let xmlParsed = false;
  try {
    const { spawnSync } = await import("node:child_process");
    const ps = spawnSync("powershell", ["-NoProfile", "-Command", `[xml]$x = Get-Content -Raw '${OUT_FILE.replace(/'/g, "''")}'; $x.mxfile.diagram.Count`], { encoding: "utf8" });
    xmlParsed = ps.status === 0;
    if (!xmlParsed) console.warn("PowerShell XML parse check failed/skipped:", ps.stderr || ps.stdout);
    else console.log("PowerShell XML parse: OK, diagrams=", ps.stdout.trim());
  } catch (e) {
    console.warn("XML parse check skipped:", e.message);
  }

  const useCaseCount = DATA.useCases.length;
  const ringkasCount = DATA.useCases.filter(u => u.pages.includes("ringkas")).length;
  console.log(`Wrote ${OUT_FILE}`);
  console.log(`Use cases: ${useCaseCount} (ringkas: ${ringkasCount})`);
  console.log(`XML validation errors: ${errors.length}`);
  console.log(`XML parser check: ${xmlParsed ? "passed" : "not run/failed"}`);
}

main().catch((e) => { console.error(e); process.exit(1); });

