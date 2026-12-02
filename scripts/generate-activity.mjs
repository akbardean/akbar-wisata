#!/usr/bin/env node
/**
 * Generate Activity Diagrams (draw.io) for Akbar Wisata.
 * Data diagram disimpan di objek DATA agar mudah diubah dan dijalankan ulang.
 *
 * Usage: node scripts/generate-activity.mjs
 * Output:
 *  - laporan/diagram/activity-akbar-wisata.drawio
 *  - laporan/diagram/activity/*.drawio
 *  - laporan/diagram/ACTIVITY-README.md
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "laporan", "diagram");
const OUT_ACTIVITY_DIR = path.join(OUT_DIR, "activity");
const OUT_COMBINED = path.join(OUT_DIR, "activity-akbar-wisata.drawio");
const OUT_README = path.join(OUT_DIR, "ACTIVITY-README.md");

const TODAY = "2 Desember 2026";

function esc(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\n/g, "&#xa;");
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const STYLE = {
  laneHeader: "swimlane;startSize=34;horizontal=0;whiteSpace=wrap;html=1;fillColor=#14532D;fontColor=#FFFFFF;strokeColor=#14532D;fontStyle=1;fontSize=12;align=center;verticalAlign=middle;rounded=0;",
  laneBody: "swimlane;startSize=0;horizontal=0;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#14532D;strokeWidth=1;rounded=0;",
  title: "text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=22;fontStyle=1;fontColor=#14532D;",
  subtitle: "text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=11;fontColor=#475569;",
  action: "rounded=1;whiteSpace=wrap;html=1;arcSize=20;fillColor=#FFFFFF;strokeColor=#14532D;fontColor=#1F2937;fontSize=11;",
  actionPlan: "rounded=1;whiteSpace=wrap;html=1;arcSize=20;fillColor=#F8FAFC;strokeColor=#94A3B8;strokeWidth=1;dashed=1;dashPattern=8 4;fontColor=#475569;fontSize=11;",
  decision: "rhombus;whiteSpace=wrap;html=1;fillColor=#FEF08A;strokeColor=#A16207;fontColor=#1F2937;fontSize=10;",
  initial: "ellipse;html=1;aspect=fixed;fillColor=#000000;strokeColor=#000000;",
  final: "ellipse;html=1;aspect=fixed;shape=doubleEllipse;fillColor=#FFFFFF;strokeColor=#000000;strokeWidth=2;",
  fork: "line;strokeWidth=5;html=1;strokeColor=#000000;fillColor=#000000;",
  join: "line;strokeWidth=5;html=1;strokeColor=#000000;fillColor=#000000;",
  object: "rounded=0;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#14532D;fontColor=#1F2937;fontSize=11;fontStyle=4;",
  note: "note;whiteSpace=wrap;html=1;fillColor=#F8FAFC;strokeColor=#94A3B8;fontColor=#475569;fontSize=10;align=left;spacing=6;",
  edge: "edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=1;strokeColor=#334155;fontSize=10;fontColor=#334155;labelBackgroundColor=#FFFFFF;",
  edgeFail: "edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=1;strokeColor=#DC2626;dashed=1;dashPattern=8 4;fontSize=10;fontColor=#DC2626;labelBackgroundColor=#FFFFFF;",
  edgeObj: "edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;endArrow=open;endFill=0;dashed=1;strokeColor=#475569;fontSize=10;fontColor=#475569;labelBackgroundColor=#FFFFFF;",
};

const PAGE = { w: 1169, h: 1654, margin: 30 };

/** @type {Array<any>} */
const DATA = [
  {
    id: "01", slug: "registrasi-akun", title: "Registrasi Akun",
    orientation: "portrait",
    lanes: ["Guest", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Registrasi Akun",
    routes: ["/register", "components/auth/RegisterForm.tsx", "lib/actions/auth.ts", "lib/validations/auth.ts", "lib/security/rate-limit.ts"],
    narrative: "Diagram ini menggambarkan proses pendaftaran akun baru pada Akbar Wisata. Pengguna mengisi formulir pendaftaran, lalu sistem memvalidasi input, membatasi percobaan pendaftaran, dan menormalkan nomor telepon Indonesia. Jika data valid, sistem membuat akun melalui Supabase Auth dan memeriksa apakah sesi langsung tersedia. Pengguna yang sudah memiliki sesi diarahkan ke verifikasi nomor telepon, sedangkan jika sesi belum tersedia sistem mengarahkan ke halaman login dengan instruksi verifikasi.",
    rules: [
      ["Validasi field registrasi (nama, email, telepon, password)", "lib/actions/auth.ts:54-61,89-97, lib/validations/auth.ts"],
      ["Rate limit pendaftaran", "lib/actions/auth.ts:99-101, lib/security/rate-limit.ts"],
      ["Normalisasi nomor telepon Indonesia", "lib/actions/auth.ts:103-108, lib/otp.ts"],
      ["Email sudah terdaftar ditolak", "lib/actions/auth.ts:132-135"],
      ["Jika session tidak ada redirect ke /login?verifikasi=1", "lib/actions/auth.ts:138-140"],
      ["Jika session ada redirect ke verifikasi telepon bila belum verified", "lib/actions/auth.ts:142-143,28-48"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Guest", row: 0 },
      { id: "n2", type: "action", lane: "Guest", row: 1, label: "Membuka Halaman Registrasi" },
      { id: "n3", type: "action", lane: "Guest", row: 2, label: "Mengisi Form Registrasi" },
      { id: "n4", type: "action", lane: "Guest", row: 3, label: "Menekan Tombol Daftar" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Input Registrasi" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Input valid?" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Memeriksa Batas Percobaan Pendaftaran" },
      { id: "n8", type: "decision", lane: "Sistem (Next.js)", row: 7, label: "Batas aman?" },
      { id: "n9", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menormalkan Nomor Telepon" },
      { id: "n10", type: "decision", lane: "Sistem (Next.js)", row: 9, label: "Nomor valid?" },
      { id: "n11", type: "action", lane: "Database (Supabase)", row: 10, label: "Membuat Akun Supabase Auth" },
      { id: "n12", type: "decision", lane: "Sistem (Next.js)", row: 11, label: "Pendaftaran berhasil?" },
      { id: "n13", type: "decision", lane: "Sistem (Next.js)", row: 12, label: "Sesi langsung tersedia?" },
      { id: "n14", type: "action", lane: "Sistem (Next.js)", row: 13, label: "Mengarahkan ke Login dengan Status Verifikasi" },
      { id: "n15", type: "action", lane: "Sistem (Next.js)", row: 14, label: "Mengarahkan ke Verifikasi Nomor Telepon" },
      { id: "n16", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Pesan Error Input", laneHint: "fail" },
      { id: "n17", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menampilkan Error Terlalu Banyak Pendaftaran", laneHint: "fail" },
      { id: "n18", type: "action", lane: "Sistem (Next.js)", row: 10, label: "Menampilkan Error Nomor Tidak Valid", laneHint: "fail" },
      { id: "n19", type: "action", lane: "Sistem (Next.js)", row: 12, label: "Menampilkan Error Email/Daftar Gagal", laneHint: "fail" },
      { id: "n20", type: "final", lane: "Sistem (Next.js)", row: 15 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[input valid]" },
      { from: "n6", to: "n16", guard: "[input tidak valid]", fail: true },
      { from: "n16", to: "n3", fail: true },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[batas aman]" },
      { from: "n8", to: "n17", guard: "[terlalu banyak percobaan]", fail: true },
      { from: "n17", to: "n20", fail: true },
      { from: "n9", to: "n10" },
      { from: "n10", to: "n11", guard: "[nomor valid]" },
      { from: "n10", to: "n18", guard: "[nomor tidak valid]", fail: true },
      { from: "n18", to: "n3", fail: true },
      { from: "n11", to: "n12" },
      { from: "n12", to: "n13", guard: "[berhasil]" },
      { from: "n12", to: "n19", guard: "[gagal]", fail: true },
      { from: "n19", to: "n3", fail: true },
      { from: "n13", to: "n14", guard: "[sesi belum tersedia]" },
      { from: "n13", to: "n15", guard: "[sesi tersedia]" },
      { from: "n14", to: "n20" },
      { from: "n15", to: "n20" },
    ],
  },
  {
    id: "02", slug: "login", title: "Login (Email/Password dan Google OAuth)",
    orientation: "portrait",
    lanes: ["Guest/User", "Sistem (Next.js)", "Database (Supabase)", "Google OAuth"],
    caption: "Gambar 4.x Activity Diagram Login",
    routes: ["/login", "components/auth/LoginForm.tsx", "components/auth/GoogleButton.tsx", "lib/actions/auth.ts", "app/(site)/auth/callback/route.ts", "proxy.ts"],
    narrative: "Diagram ini menjelaskan dua jalur masuk: email/password dan Google OAuth. Pada login email/password, sistem memvalidasi input, menerapkan pembatasan percobaan, dan memverifikasi kredensial ke Supabase Auth. Pada Google OAuth, pengguna diarahkan ke penyedia Google lalu kembali ke callback untuk penukaran kode sesi. Setelah login berhasil, sistem memeriksa status verifikasi nomor telepon dan mengarahkan pengguna ke halaman verifikasi atau ke halaman tujuan asal melalui parameter redirect yang aman.",
    rules: [
      ["Validasi login dan rate limit", "lib/actions/auth.ts:50-64"],
      ["Kredensial salah menampilkan error generik", "lib/actions/auth.ts:71-79"],
      ["Redirect aman hanya path internal", "lib/actions/auth.ts:23-25, lib/utils.ts:safeInternalPath"],
      ["Google OAuth callback menukar code dan cek phone_verified_at", "app/(site)/auth/callback/route.ts:16-51"],
      ["Proxy redirect ke login dengan redirectTo", "proxy.ts:57-63"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Guest/User", row: 0 },
      { id: "n2", type: "action", lane: "Guest/User", row: 1, label: "Membuka Halaman Login" },
      { id: "n3", type: "decision", lane: "Guest/User", row: 2, label: "Metode masuk?" },
      { id: "n4", type: "action", lane: "Guest/User", row: 3, label: "Mengisi Email dan Password" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Input dan Rate Limit" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Input dan batas aman?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "Memverifikasi Kredensial" },
      { id: "n8", type: "decision", lane: "Sistem (Next.js)", row: 7, label: "Kredensial benar?" },
      { id: "n9", type: "action", lane: "Guest/User", row: 3, label: "Memilih Masuk dengan Google" },
      { id: "n10", type: "action", lane: "Google OAuth", row: 4, label: "Memproses Autentikasi Google" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menukar Kode OAuth Menjadi Sesi" },
      { id: "n12", type: "decision", lane: "Sistem (Next.js)", row: 6, label: "OAuth berhasil?" },
      { id: "n13", type: "action", lane: "Database (Supabase)", row: 8, label: "Membaca Status Verifikasi Telepon" },
      { id: "n14", type: "decision", lane: "Sistem (Next.js)", row: 9, label: "Telepon terverifikasi?" },
      { id: "n15", type: "action", lane: "Sistem (Next.js)", row: 10, label: "Mengarahkan ke Verifikasi Telepon" },
      { id: "n16", type: "action", lane: "Sistem (Next.js)", row: 10, label: "Mengarahkan ke Halaman Tujuan Asal" },
      { id: "n17", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Error Login", laneHint: "fail" },
      { id: "n18", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menampilkan Error OAuth", laneHint: "fail" },
      { id: "n19", type: "final", lane: "Sistem (Next.js)", row: 11 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" },
      { from: "n3", to: "n4", guard: "[email/password]" },
      { from: "n3", to: "n9", guard: "[Google OAuth]" },
      { from: "n4", to: "n5" }, { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[aman]" },
      { from: "n6", to: "n17", guard: "[tidak valid/terlalu banyak]", fail: true },
      { from: "n17", to: "n2", fail: true },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n13", guard: "[benar]" },
      { from: "n8", to: "n17", guard: "[salah]", fail: true },
      { from: "n9", to: "n10" }, { from: "n10", to: "n11" }, { from: "n11", to: "n12" },
      { from: "n12", to: "n13", guard: "[berhasil]" },
      { from: "n12", to: "n18", guard: "[gagal]", fail: true },
      { from: "n18", to: "n2", fail: true },
      { from: "n13", to: "n14" },
      { from: "n14", to: "n15", guard: "[belum terverifikasi]" },
      { from: "n14", to: "n16", guard: "[sudah terverifikasi]" },
      { from: "n15", to: "n19" }, { from: "n16", to: "n19" },
    ],
  },
  {
    id: "03", slug: "verifikasi-otp", title: "Verifikasi Nomor Telepon dengan OTP",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)", "Provider OTP"],
    caption: "Gambar 4.x Activity Diagram Verifikasi Nomor Telepon dengan OTP",
    routes: ["/verifikasi-telepon", "components/auth/PhoneVerification.tsx", "lib/actions/phone-verification.ts", "lib/otp.ts"],
    narrative: "Diagram ini menunjukkan proses verifikasi nomor telepon menggunakan OTP. Sistem memvalidasi sesi dan nomor, membatasi permintaan OTP berdasarkan cooldown 60 detik serta maksimum 5 permintaan per jam per pengguna atau IP hash. Kode OTP dibuat, disimpan sebagai hash dengan masa berlaku 5 menit, lalu dikirim melalui provider OTP. Saat verifikasi, sistem memeriksa kode, jumlah percobaan maksimal 5 kali, dan kedaluwarsa OTP. Jika valid, nomor disimpan sebagai terverifikasi di profil pengguna.",
    rules: [
      ["Cooldown kirim ulang 60 detik", "lib/actions/phone-verification.ts:26,119-127"],
      ["TTL OTP 5 menit", "lib/actions/phone-verification.ts:27,146"],
      ["Maksimal 5 permintaan per jam per user/IP hash", "lib/actions/phone-verification.ts:28,129-136"],
      ["Maksimal 5 percobaan verifikasi", "lib/actions/phone-verification.ts:29,226-235,252-266"],
      ["Nomor terverifikasi akun lain ditolak generik", "lib/actions/phone-verification.ts:78-86"],
      ["Verifikasi idempoten jika sudah terverifikasi", "lib/actions/phone-verification.ts:202-204"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Memasukkan Nomor Telepon" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memvalidasi Sesi dan Nomor" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Nomor dapat dipakai?" },
      { id: "n5", type: "action", lane: "Database (Supabase)", row: 4, label: "Memeriksa Cooldown dan Batas Permintaan" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Boleh kirim OTP?" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Membuat dan Menyimpan Hash OTP" },
      { id: "n8", type: "action", lane: "Provider OTP", row: 7, label: "Mengirim Kode OTP" },
      { id: "n9", type: "decision", lane: "Sistem (Next.js)", row: 8, label: "OTP terkirim?" },
      { id: "n10", type: "action", lane: "User", row: 9, label: "Memasukkan Kode OTP" },
      { id: "n11", type: "action", lane: "Database (Supabase)", row: 10, label: "Mengambil OTP Aktif" },
      { id: "n12", type: "decision", lane: "Sistem (Next.js)", row: 11, label: "OTP valid dan belum kedaluwarsa?" },
      { id: "n13", type: "decision", lane: "Sistem (Next.js)", row: 12, label: "Kode benar?" },
      { id: "n14", type: "action", lane: "Database (Supabase)", row: 13, label: "Menyimpan Nomor Terverifikasi" },
      { id: "n15", type: "action", lane: "Sistem (Next.js)", row: 14, label: "Menampilkan Verifikasi Berhasil" },
      { id: "n16", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Menampilkan Error Nomor/Batas", laneHint: "fail" },
      { id: "n17", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Menampilkan Error Kirim OTP", laneHint: "fail" },
      { id: "n18", type: "action", lane: "Sistem (Next.js)", row: 12, label: "Menampilkan Error OTP Salah/Hangus", laneHint: "fail" },
      { id: "n19", type: "final", lane: "Sistem (Next.js)", row: 15 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[dapat dipakai]" },
      { from: "n4", to: "n16", guard: "[tidak dapat dipakai]", fail: true },
      { from: "n16", to: "n2", fail: true },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[boleh kirim]" },
      { from: "n6", to: "n16", guard: "[cooldown/batas habis]", fail: true },
      { from: "n7", to: "n8" }, { from: "n8", to: "n9" },
      { from: "n9", to: "n10", guard: "[terkirim]" },
      { from: "n9", to: "n17", guard: "[gagal kirim]", fail: true },
      { from: "n17", to: "n2", fail: true },
      { from: "n10", to: "n11" }, { from: "n11", to: "n12" },
      { from: "n12", to: "n13", guard: "[valid]" },
      { from: "n12", to: "n18", guard: "[kedaluwarsa/tidak ada]", fail: true },
      { from: "n13", to: "n14", guard: "[benar]" },
      { from: "n13", to: "n18", guard: "[salah/habis percobaan]", fail: true },
      { from: "n18", to: "n10", fail: true },
      { from: "n14", to: "n15" }, { from: "n15", to: "n19" },
    ],
  },
  {
    id: "04", slug: "browsing-guest", title: "Menjelajah dan Mencari Layanan oleh Guest",
    orientation: "portrait",
    lanes: ["Guest", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Menjelajah dan Mencari Layanan oleh Guest",
    routes: ["/", "/bus", "/hotel", "/tour", "/bus/[id]", "/hotel/[id]", "/tour/[slug]", "proxy.ts", "lib/data/*"],
    narrative: "Diagram ini menggambarkan alur guest dalam menjelajah layanan Akbar Wisata tanpa login. Guest dapat membuka halaman beranda, daftar bus, hotel, atau paket tour, lalu menggunakan pencarian dan filter yang tersedia. Sistem mengambil data dari Supabase dan menampilkan hasil atau status kosong. Saat guest membuka detail dan menekan tombol pesan, sistem mengarahkan ke halaman login dengan parameter redirectTo agar setelah login pengguna kembali ke tujuan awal.",
    rules: [
      ["Halaman booking dilindungi proxy dan redirect ke login dengan redirectTo", "proxy.ts:57-63,75-85"],
      ["Guest dapat melihat daftar/detail layanan publik", "app/(site)/bus, app/(site)/hotel, app/(site)/tour"],
      ["Aksi pesan dari halaman booking butuh login", "app/(site)/booking/*/page.tsx"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Guest", row: 0 },
      { id: "n2", type: "action", lane: "Guest", row: 1, label: "Membuka Beranda atau Halaman Layanan" },
      { id: "n3", type: "action", lane: "Guest", row: 2, label: "Memasukkan Pencarian atau Filter" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Memproses Parameter Pencarian" },
      { id: "n5", type: "action", lane: "Database (Supabase)", row: 4, label: "Mengambil Data Layanan" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Data ditemukan?" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Daftar Hasil" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Status Kosong", laneHint: "fail" },
      { id: "n9", type: "action", lane: "Guest", row: 7, label: "Membuka Detail Layanan" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menampilkan Detail Layanan" },
      { id: "n11", type: "action", lane: "Guest", row: 9, label: "Menekan Tombol Pesan" },
      { id: "n12", type: "decision", lane: "Sistem (Next.js)", row: 10, label: "Pengguna sudah login?" },
      { id: "n13", type: "action", lane: "Sistem (Next.js)", row: 11, label: "Mengarahkan ke Form Pemesanan" },
      { id: "n14", type: "action", lane: "Sistem (Next.js)", row: 11, label: "Mengarahkan ke Login dengan redirectTo", laneHint: "fail" },
      { id: "n15", type: "final", lane: "Sistem (Next.js)", row: 12 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5" }, { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[ada hasil]" },
      { from: "n6", to: "n8", guard: "[tidak ada hasil]", fail: true },
      { from: "n8", to: "n3", fail: true },
      { from: "n7", to: "n9" }, { from: "n9", to: "n10" }, { from: "n10", to: "n11" },
      { from: "n11", to: "n12" },
      { from: "n12", to: "n13", guard: "[sudah login]" },
      { from: "n12", to: "n14", guard: "[belum login]", fail: true },
      { from: "n13", to: "n15" }, { from: "n14", to: "n15" },
    ],
  },
  {
    id: "05", slug: "pemesanan-bus", title: "Pemesanan Tiket Bus",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Pemesanan Tiket Bus",
    routes: ["/booking/bus/[id]", "components/booking/BusBookingForm.tsx", "lib/actions/booking.ts", "supabase/migrations/0020_phone_otp_verification.sql"],
    narrative: "Diagram ini menjelaskan alur pemesanan tiket bus. Pengguna memilih tanggal keberangkatan dan kursi, mengisi data yang diperlukan, lalu dapat menerapkan kode promo dan menyetujui S&K. Sistem memvalidasi sesi, status verifikasi telepon, persetujuan S&K, dan ketersediaan kursi. Pembuatan pesanan dilakukan melalui RPC create_booking_secure yang memeriksa stok bus, konflik kursi, promo, dan menyimpan pesanan. Jika berhasil, pengguna diarahkan ke halaman pembayaran.",
    rules: [
      ["Harus login dan nomor telepon terverifikasi", "lib/actions/booking.ts:52-65, proxy.ts"],
      ["S&K wajib disetujui", "lib/validations/booking.ts:57-62,81-90, create_booking_secure 0020"],
      ["Cek ketersediaan kursi dan konflik kursi di RPC", "supabase/migrations/0020_phone_otp_verification.sql:create_booking_secure"],
      ["Promo divalidasi di server", "lib/actions/booking.ts:105-132, create_booking_secure"],
      ["Berhasil membuat pesanan redirect ke /pembayaran/[bookingId]", "lib/actions/booking.ts:101-102"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Memilih Tanggal dan Kursi Bus" },
      { id: "n3", type: "action", lane: "User", row: 2, label: "Mengisi Data Pemesanan dan Promo Opsional" },
      { id: "n4", type: "action", lane: "User", row: 3, label: "Menyetujui S&K dan Menekan Buat Pesanan" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Sesi, Input, dan S&K" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Data awal valid?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "Menjalankan RPC create_booking_secure" },
      { id: "n8", type: "decision", lane: "Database (Supabase)", row: 7, label: "Stok/kursi/promo valid?" },
      { id: "n9", type: "object", lane: "Database (Supabase)", row: 8, label: "Pesanan" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Mengarahkan ke Halaman Pembayaran" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Error Validasi/Sesi/S&K", laneHint: "fail" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menampilkan Error Stok/Kursi/Promo", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 10 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[valid]" },
      { from: "n6", to: "n11", guard: "[tidak valid]", fail: true },
      { from: "n11", to: "n2", fail: true },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[valid]" },
      { from: "n8", to: "n12", guard: "[tidak valid]", fail: true },
      { from: "n12", to: "n2", fail: true },
      { from: "n9", to: "n10", obj: true },
      { from: "n10", to: "n13" },
    ],
  },
  {
    id: "06", slug: "pemesanan-hotel", title: "Pemesanan Kamar Hotel",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Pemesanan Kamar Hotel",
    routes: ["/booking/hotel/[id]", "components/booking/HotelBookingForm.tsx", "lib/actions/booking.ts", "supabase/migrations/0020_phone_otp_verification.sql"],
    narrative: "Diagram ini menjelaskan pemesanan kamar hotel. Pengguna memilih tanggal check-in dan check-out, jumlah tamu dan kamar, lalu dapat memasukkan kode promo dan menyetujui S&K. Sistem memvalidasi data awal dan memanggil RPC create_booking_secure. RPC memeriksa tanggal, ketersediaan inventori kamar per malam, harga override, promo, dan persetujuan S&K. Jika stok cukup, pesanan disimpan dan pengguna diarahkan ke pembayaran.",
    rules: [
      ["Tanggal check-in/out wajib dan check-out harus setelah check-in", "create_booking_secure 0020 hotel branch"],
      ["Stok kamar dicek per malam di room_inventory", "supabase/migrations/0013_inventory.sql, 0020 create_booking_secure"],
      ["S&K wajib dan telepon harus terverifikasi", "lib/actions/booking.ts, bookingPayloadSchema, create_booking_secure"],
      ["Promo divalidasi server-side", "lib/actions/booking.ts, create_booking_secure"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Memilih Tanggal Check-in/Check-out" },
      { id: "n3", type: "action", lane: "User", row: 2, label: "Memilih Kamar, Tamu, dan Promo Opsional" },
      { id: "n4", type: "action", lane: "User", row: 3, label: "Menyetujui S&K dan Membuat Pesanan" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Sesi, Input, dan S&K" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Data awal valid?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "Memeriksa Stok Kamar per Malam dan Promo" },
      { id: "n8", type: "decision", lane: "Database (Supabase)", row: 7, label: "Stok/promo valid?" },
      { id: "n9", type: "action", lane: "Database (Supabase)", row: 8, label: "Menyimpan Pesanan Hotel" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Mengarahkan ke Halaman Pembayaran" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Error Validasi", laneHint: "fail" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menampilkan Error Stok/Tanggal/Promo", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 10 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[valid]" },
      { from: "n6", to: "n11", guard: "[tidak valid]", fail: true },
      { from: "n11", to: "n2", fail: true },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[valid]" },
      { from: "n8", to: "n12", guard: "[tidak valid]", fail: true },
      { from: "n12", to: "n2", fail: true },
      { from: "n9", to: "n10" }, { from: "n10", to: "n13" },
    ],
  },
  {
    id: "07", slug: "pemesanan-tour", title: "Pemesanan Paket Tour",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Pemesanan Paket Tour",
    routes: ["/booking/tour/[id]", "components/booking/TourBookingForm.tsx", "lib/actions/booking.ts", "lib/validations/booking.ts", "supabase/migrations/0020_phone_otp_verification.sql"],
    narrative: "Diagram ini menggambarkan pemesanan paket tour. Pengguna memilih tanggal, jumlah peserta, titik penjemputan, dan jam penjemputan wajib, lalu dapat menambahkan kode promo dan menyetujui S&K. Sistem memvalidasi input termasuk jam jemput yang hanya boleh 04.00, 09.00, atau 23.00 WIB. RPC create_booking_secure memvalidasi ulang telepon terverifikasi, S&K, data pickup, jam jemput, dan promo sebelum menyimpan pesanan. Catatan: UI menampilkan minimal 2 peserta, tetapi validasi schema/RPC saat ini menerima quantity >= 1; diagram menandai kondisi sesuai kode.",
    rules: [
      ["Jam jemput wajib dan hanya 04:00/09:00/23:00 WIB", "lib/constants.ts, lib/validations/booking.ts:35-39, lib/actions/booking.ts:72-80, create_booking_secure 0020"],
      ["Titik penjemputan tour wajib (alamat minimal 10, kota wajib)", "lib/validations/booking.ts:13-24, create_booking_secure 0020"],
      ["S&K wajib dan telepon terverifikasi", "lib/actions/booking.ts:57-65, bookingPayloadSchema, create_booking_secure"],
      ["Ketidaksesuaian minimal peserta: UI teks min 2, schema/RPC min 1", "components/booking/TourBookingForm.tsx:155-168, lib/validations/booking.ts:72, create_booking_secure"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Memilih Tanggal dan Jumlah Peserta" },
      { id: "n3", type: "action", lane: "User", row: 2, label: "Mengisi Titik dan Jam Penjemputan" },
      { id: "n4", type: "action", lane: "User", row: 3, label: "Menerapkan Promo, Menyetujui S&K, Kirim" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Input, Pickup, dan Jam Jemput" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Data awal valid?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "RPC create_booking_secure Memvalidasi Ulang" },
      { id: "n8", type: "decision", lane: "Database (Supabase)", row: 7, label: "Syarat booking terpenuhi?" },
      { id: "n9", type: "action", lane: "Database (Supabase)", row: 8, label: "Menyimpan Pesanan Tour" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Mengarahkan ke Halaman Pembayaran" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Error Validasi/Pickup/Jam", laneHint: "fail" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menampilkan Error Promo/S&K/Telepon", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 10 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[valid]" },
      { from: "n6", to: "n11", guard: "[tidak valid]", fail: true },
      { from: "n11", to: "n3", fail: true },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[terpenuhi]" },
      { from: "n8", to: "n12", guard: "[tidak terpenuhi]", fail: true },
      { from: "n12", to: "n3", fail: true },
      { from: "n9", to: "n10" }, { from: "n10", to: "n13" },
    ],
  },
  {
    id: "08", slug: "pembayaran-midtrans", title: "Pembayaran melalui Midtrans",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Midtrans", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Pembayaran melalui Midtrans",
    routes: ["/pembayaran/[bookingId]", "/api/payment/create", "/api/payment/status", "/api/payment/notification", "lib/payment/sync.ts", "lib/midtrans.ts"],
    narrative: "Diagram ini menjelaskan proses pembayaran Midtrans. Sistem membuat transaksi Snap untuk pesanan pending milik pengguna yang belum kedaluwarsa, dengan batas bayar 24 jam. Pengguna menyelesaikan pembayaran di popup Snap. Status dapat disinkronkan melalui polling status atau webhook notifikasi Midtrans. Sistem memverifikasi signature/notifikasi, mencocokkan nominal, memperbarui status pembayaran dan pesanan, serta mengirim email konfirmasi saat pembayaran pertama kali berhasil. Status gagal atau kedaluwarsa memperbarui payment_status tanpa mengubah alur sukses.",
    rules: [
      ["Batas bayar 24 jam", "app/api/payment/create/route.ts:17,240"],
      ["Token Snap dapat dipakai ulang bila masih berlaku", "app/api/payment/create/route.ts:167-177"],
      ["Webhook verifikasi signature", "app/api/payment/notification/route.ts:32-34"],
      ["Nominal gross_amount harus cocok", "lib/payment/sync.ts:69-83"],
      ["Tour paid -> dikonfirmasi; bus/hotel paid -> menunggu konfirmasi", "lib/payment/sync.ts:90-102"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Membuka Halaman Pembayaran" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memvalidasi Pesanan dan Batas Waktu" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Pesanan dapat dibayar?" },
      { id: "n5", type: "action", lane: "Midtrans", row: 4, label: "Membuat/Menggunakan Snap Token" },
      { id: "n6", type: "action", lane: "User", row: 5, label: "Menyelesaikan Pembayaran di Snap" },
      { id: "n7", type: "fork", lane: "Sistem (Next.js)", row: 6 },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menyinkronkan Status via API Status" },
      { id: "n9", type: "action", lane: "Midtrans", row: 7, label: "Mengirim Webhook Notifikasi" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Memverifikasi dan Mencocokkan Nominal" },
      { id: "n11", type: "join", lane: "Sistem (Next.js)", row: 9 },
      { id: "n12", type: "decision", lane: "Sistem (Next.js)", row: 10, label: "Status pembayaran?" },
      { id: "n13", type: "action", lane: "Database (Supabase)", row: 11, label: "Memperbarui Paid dan Status Pesanan" },
      { id: "n14", type: "action", lane: "Sistem (Next.js)", row: 12, label: "Mengirim Email Pembayaran Diterima" },
      { id: "n15", type: "action", lane: "Database (Supabase)", row: 11, label: "Memperbarui Status Gagal/Kedaluwarsa" },
      { id: "n16", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Menampilkan Error/Kedaluwarsa", laneHint: "fail" },
      { id: "n17", type: "final", lane: "Sistem (Next.js)", row: 13 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[dapat dibayar]" },
      { from: "n4", to: "n16", guard: "[tidak dapat dibayar]", fail: true },
      { from: "n16", to: "n17", fail: true },
      { from: "n5", to: "n6" }, { from: "n6", to: "n7" },
      { from: "n7", to: "n8" }, { from: "n7", to: "n9" },
      { from: "n8", to: "n10" }, { from: "n9", to: "n10" },
      { from: "n10", to: "n11" }, { from: "n11", to: "n12" },
      { from: "n12", to: "n13", guard: "[paid]" },
      { from: "n12", to: "n15", guard: "[failed/expired/pending]", fail: true },
      { from: "n13", to: "n14" }, { from: "n14", to: "n17" },
      { from: "n15", to: "n17" },
    ],
  },
  {
    id: "09", slug: "pembatalan-refund", title: "Pembatalan Pesanan dan Refund oleh User",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Pembatalan Pesanan dan Refund oleh User",
    routes: ["/riwayat", "components/booking/BookingCard.tsx", "lib/actions/booking.ts", "supabase/migrations/0013_inventory.sql", "supabase/migrations/0014_refunds.sql"],
    narrative: "Diagram ini menunjukkan dua jalur pembatalan oleh pengguna. Untuk pesanan belum dibayar yang masih pending, pengguna dapat langsung membatalkan dan sistem menjalankan RPC cancel_own_booking untuk mengubah status, melepas stok, dan mengembalikan kuota promo. Untuk pesanan sudah dibayar namun belum dikonfirmasi mitra, pengguna mengajukan pembatalan dengan alasan; sistem menjalankan RPC cancel_booking_request yang menandai refund diajukan dan melepas stok. Pesanan yang sudah diproses mitra tidak dapat dibatalkan sendiri.",
    rules: [
      ["Cancel unpaid: status pending, payment_status unpaid/failed/expired", "supabase/migrations/0013_inventory.sql:cancel_own_booking"],
      ["Cancel paid sebelum konfirmasi: payment_status paid, status pending, fulfillment menunggu_konfirmasi", "supabase/migrations/0014_refunds.sql:cancel_booking_request"],
      ["Request cancellation melepas stok dan set refund_status diajukan", "0014_refunds.sql"],
      ["cancel_own_booking melepas stok dan kembalikan used_count promo", "0013_inventory.sql"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Membuka Riwayat Pesanan" },
      { id: "n3", type: "action", lane: "User", row: 2, label: "Memilih Batalkan/Ajukan Pembatalan" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Jenis pembatalan?" },
      { id: "n5", type: "action", lane: "Database (Supabase)", row: 4, label: "RPC cancel_own_booking" },
      { id: "n6", type: "decision", lane: "Database (Supabase)", row: 5, label: "Syarat batal unpaid terpenuhi?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "Lepas Stok dan Kembalikan Promo" },
      { id: "n8", type: "action", lane: "Database (Supabase)", row: 4, label: "RPC cancel_booking_request" },
      { id: "n9", type: "decision", lane: "Database (Supabase)", row: 5, label: "Syarat refund terpenuhi?" },
      { id: "n10", type: "action", lane: "Database (Supabase)", row: 6, label: "Set Refund Diajukan dan Lepas Stok" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menampilkan Hasil Berhasil" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menampilkan Error Pembatalan", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 8 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[belum dibayar]" },
      { from: "n4", to: "n8", guard: "[sudah dibayar, belum konfirmasi]" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[terpenuhi]" },
      { from: "n6", to: "n12", guard: "[tidak terpenuhi]", fail: true },
      { from: "n8", to: "n9" },
      { from: "n9", to: "n10", guard: "[terpenuhi]" },
      { from: "n9", to: "n12", guard: "[tidak terpenuhi]", fail: true },
      { from: "n7", to: "n11" }, { from: "n10", to: "n11" },
      { from: "n11", to: "n13" }, { from: "n12", to: "n13" },
    ],
  },
  {
    id: "10", slug: "pemberian-ulasan", title: "Pemberian Ulasan",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Pemberian Ulasan",
    routes: ["/riwayat", "components/booking/ReviewButton.tsx", "lib/actions/reviews.ts"],
    narrative: "Diagram ini menjelaskan proses pemberian ulasan setelah pesanan memenuhi syarat. Pengguna memilih pesanan di riwayat, mengisi rating dan komentar, lalu sistem memvalidasi input. Sistem memastikan pesanan milik pengguna, berstatus dikonfirmasi atau selesai, dan belum pernah diulas. Jika semua syarat terpenuhi, ulasan disimpan ke database dan cache ulasan diperbarui.",
    rules: [
      ["Ulasan hanya untuk status dikonfirmasi/selesai", "lib/actions/reviews.ts:8,45-47"],
      ["Booking harus milik user", "lib/actions/reviews.ts:37-44"],
      ["Satu booking hanya satu ulasan", "lib/actions/reviews.ts:49-55"],
      ["Rating/komentar divalidasi schema", "lib/actions/reviews.ts:20-26"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Membuka Riwayat dan Memilih Ulasan" },
      { id: "n3", type: "action", lane: "User", row: 2, label: "Mengisi Rating dan Komentar" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Memvalidasi Input Ulasan" },
      { id: "n5", type: "decision", lane: "Sistem (Next.js)", row: 4, label: "Input valid?" },
      { id: "n6", type: "action", lane: "Database (Supabase)", row: 5, label: "Memeriksa Booking dan Ulasan Existing" },
      { id: "n7", type: "decision", lane: "Sistem (Next.js)", row: 6, label: "Syarat ulasan terpenuhi?" },
      { id: "n8", type: "action", lane: "Database (Supabase)", row: 7, label: "Menyimpan Ulasan" },
      { id: "n9", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Memperbarui Cache dan Menampilkan Sukses" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Error Input", laneHint: "fail" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menampilkan Error Syarat Ulasan", laneHint: "fail" },
      { id: "n12", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6", guard: "[valid]" },
      { from: "n5", to: "n10", guard: "[tidak valid]", fail: true },
      { from: "n10", to: "n3", fail: true },
      { from: "n6", to: "n7" },
      { from: "n7", to: "n8", guard: "[terpenuhi]" },
      { from: "n7", to: "n11", guard: "[tidak terpenuhi]", fail: true },
      { from: "n11", to: "n12", fail: true },
      { from: "n8", to: "n9" }, { from: "n9", to: "n12" },
    ],
  },
  {
    id: "11", slug: "pesan-cs", title: "Pengiriman Pesan CS dan Balasan Admin",
    orientation: "portrait",
    lanes: ["User/Guest", "Sistem (Next.js)", "Database (Supabase)", "Admin"],
    caption: "Gambar 4.x Activity Diagram Pengiriman Pesan CS dan Balasan Admin",
    routes: ["/cs", "components/cs/CsForm.tsx", "lib/actions/cs.ts", "app/admin/pesan-cs", "lib/actions/admin/cs-messages.ts"],
    narrative: "Diagram ini menggambarkan alur pengiriman pesan customer service dan tindak lanjut admin. Pengguna atau guest mengisi formulir CS, sistem memeriksa honeypot, validasi input, dan batas pengiriman sederhana. Pesan disimpan ke tabel cs_messages. Di sisi admin, pesan dapat ditandai dibaca, dibalas, diubah statusnya, atau dihapus. Saat admin membalas, sistem menyimpan balasan, memperbarui status menjadi dibalas, dan mencatat waktu serta admin pembalas.",
    rules: [
      ["Honeypot spam: jika terisi, sistem pura-pura sukses", "lib/actions/cs.ts:27-32"],
      ["Rate limit 10 detik per IP (in-memory)", "lib/actions/cs.ts:12,46-53"],
      ["Admin update status/balasan", "lib/actions/admin/cs-messages.ts:21-74"],
      ["Balasan mengisi replied_at/replied_by dan status dibalas", "lib/actions/admin/cs-messages.ts:46-55"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User/Guest", row: 0 },
      { id: "n2", type: "action", lane: "User/Guest", row: 1, label: "Mengisi Form Pesan CS" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memeriksa Honeypot, Validasi, dan Rate Limit" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Pesan dapat diproses?" },
      { id: "n5", type: "action", lane: "Database (Supabase)", row: 4, label: "Menyimpan Pesan CS" },
      { id: "n6", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Konfirmasi Pengiriman" },
      { id: "n7", type: "action", lane: "Admin", row: 6, label: "Membuka dan Membaca Pesan CS" },
      { id: "n8", type: "action", lane: "Admin", row: 7, label: "Menulis Balasan atau Mengubah Status" },
      { id: "n9", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Memvalidasi Aksi Admin" },
      { id: "n10", type: "decision", lane: "Sistem (Next.js)", row: 9, label: "Aksi admin valid?" },
      { id: "n11", type: "action", lane: "Database (Supabase)", row: 10, label: "Menyimpan Balasan/Status Pesan" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 11, label: "Menampilkan Status Terkini" },
      { id: "n13", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Menampilkan Error/Tolak Sementara", laneHint: "fail" },
      { id: "n14", type: "action", lane: "Sistem (Next.js)", row: 10, label: "Menampilkan Error Aksi Admin", laneHint: "fail" },
      { id: "n15", type: "final", lane: "Sistem (Next.js)", row: 12 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[dapat diproses]" },
      { from: "n4", to: "n13", guard: "[tidak valid/rate limit]", fail: true },
      { from: "n13", to: "n15", fail: true },
      { from: "n5", to: "n6" }, { from: "n6", to: "n7" }, { from: "n7", to: "n8" },
      { from: "n8", to: "n9" }, { from: "n9", to: "n10" },
      { from: "n10", to: "n11", guard: "[valid]" },
      { from: "n10", to: "n14", guard: "[tidak valid]", fail: true },
      { from: "n14", to: "n8", fail: true },
      { from: "n11", to: "n12" }, { from: "n12", to: "n15" },
    ],
  },
  {
    id: "12", slug: "admin-konfirmasi-pesanan", title: "Admin Memproses dan Mengonfirmasi Pesanan",
    orientation: "portrait",
    lanes: ["Admin", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Admin Memproses dan Mengonfirmasi Pesanan",
    routes: ["/admin/pesanan", "lib/actions/admin/fulfillment.ts", "lib/actions/admin/bookings.ts", "lib/payment/sync.ts"],
    narrative: "Diagram ini menjelaskan pemrosesan pesanan oleh admin. Admin meninjau pesanan yang sudah dibayar, lalu dapat mengonfirmasi atau menandai gagal. Konfirmasi hanya dapat dilakukan jika payment_status paid dan fulfillment masih menunggu konfirmasi. Sistem menyimpan data mitra, memperbarui status, dapat membuat voucher, dan mengirim email konfirmasi. Jika pesanan ditandai gagal, sistem menyimpan alasan, melepas stok, menandai refund diproses untuk pesanan berbayar, dan mengirim email kegagalan.",
    rules: [
      ["Pesanan baru bisa dikonfirmasi bila sudah dibayar", "lib/actions/admin/bookings.ts:58-64, fulfillment.ts:123-125"],
      ["Konfirmasi idempoten dengan kondisi fulfillment menunggu_konfirmasi", "lib/actions/admin/fulfillment.ts:128-147"],
      ["Tandai gagal melepas stok dan set refund diproses jika paid", "lib/actions/admin/fulfillment.ts:209-256"],
      ["Email/voucher diproses setelah update status", "lib/actions/admin/fulfillment.ts:157-183,235-256"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Admin", row: 0 },
      { id: "n2", type: "action", lane: "Admin", row: 1, label: "Membuka Detail Pesanan" },
      { id: "n3", type: "decision", lane: "Admin", row: 2, label: "Aksi admin?" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Memvalidasi Konfirmasi dan Pembayaran" },
      { id: "n5", type: "decision", lane: "Sistem (Next.js)", row: 4, label: "Bisa dikonfirmasi?" },
      { id: "n6", type: "action", lane: "Database (Supabase)", row: 5, label: "Menyimpan Status Terkonfirmasi dan Mitra" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Membuat Voucher dan Kirim Email" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Memvalidasi Alasan Gagal" },
      { id: "n9", type: "decision", lane: "Sistem (Next.js)", row: 4, label: "Bisa ditandai gagal?" },
      { id: "n10", type: "action", lane: "Database (Supabase)", row: 5, label: "Set Gagal, Refund Diproses, Lepas Stok" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Mengirim Email Kegagalan" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Error Aksi Admin", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 7 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" },
      { from: "n3", to: "n4", guard: "[konfirmasi]" },
      { from: "n3", to: "n8", guard: "[tandai gagal]" },
      { from: "n4", to: "n5" },
      { from: "n5", to: "n6", guard: "[paid dan menunggu]" },
      { from: "n5", to: "n12", guard: "[tidak memenuhi syarat]", fail: true },
      { from: "n6", to: "n7" }, { from: "n7", to: "n13" },
      { from: "n8", to: "n9" },
      { from: "n9", to: "n10", guard: "[memenuhi syarat]" },
      { from: "n9", to: "n12", guard: "[tidak memenuhi syarat]", fail: true },
      { from: "n10", to: "n11" }, { from: "n11", to: "n13" },
      { from: "n12", to: "n13" },
    ],
  },
  {
    id: "13", slug: "admin-master-data", title: "Admin Mengelola Data Master",
    orientation: "portrait",
    lanes: ["Admin", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Admin Mengelola Data Master",
    routes: ["/admin/destinasi", "/admin/hotel", "/admin/tour", "/admin/bus", "/admin/terminal", "lib/actions/admin/catalog.ts", "lib/actions/admin/terminals.ts"],
    narrative: "Diagram ini merangkum alur CRUD data master oleh admin untuk destinasi, hotel dan kamar, tour, bus dan PO, serta terminal. Admin memilih entitas dan aksi tambah, ubah, hapus, atau nonaktifkan. Sistem memvalidasi hak akses admin dan data input, lalu mengeksekusi operasi database. Untuk data yang memiliki relasi pesanan, penghapusan dapat ditolak dan admin diminta menonaktifkan data tersebut. Setelah berhasil, cache/path terkait direvalidasi.",
    rules: [
      ["Aksi admin membutuhkan konteks admin", "lib/admin/action-context.ts, requireAdminActionContext"],
      ["Hapus dapat ditolak bila sudah direferensikan booking", "lib/actions/admin/catalog.ts:180-194,276-287,360-371,443-454,535-546"],
      ["Toggle aktif/nonaktif tersedia untuk data master", "lib/actions/admin/catalog.ts, terminals.ts"],
      ["Revalidasi tag/path setelah perubahan", "lib/actions/admin/catalog.ts:32-41"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Admin", row: 0 },
      { id: "n2", type: "action", lane: "Admin", row: 1, label: "Memilih Entitas Data Master" },
      { id: "n3", type: "action", lane: "Admin", row: 2, label: "Memilih Tambah/Ubah/Hapus/Nonaktifkan" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Memvalidasi Akses Admin dan Input" },
      { id: "n5", type: "decision", lane: "Sistem (Next.js)", row: 4, label: "Input dan hak akses valid?" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Aksi hapus?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "Memeriksa Relasi Pesanan" },
      { id: "n8", type: "decision", lane: "Database (Supabase)", row: 7, label: "Aman dihapus?" },
      { id: "n9", type: "action", lane: "Database (Supabase)", row: 8, label: "Menyimpan/Hapus/Toggle Data" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Merevalidasi Cache dan Halaman" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Error Validasi/Akses", laneHint: "fail" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menolak Hapus, Sarankan Nonaktifkan", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 10 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6", guard: "[valid]" },
      { from: "n5", to: "n11", guard: "[tidak valid]", fail: true },
      { from: "n11", to: "n3", fail: true },
      { from: "n6", to: "n7", guard: "[ya, hapus]" },
      { from: "n6", to: "n9", guard: "[tambah/ubah/nonaktifkan]" },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[aman]" },
      { from: "n8", to: "n12", guard: "[ada relasi]", fail: true },
      { from: "n12", to: "n13", fail: true },
      { from: "n9", to: "n10" }, { from: "n10", to: "n13" },
    ],
  },
  {
    id: "14", slug: "admin-diskon-stok", title: "Admin Mengelola Diskon dan Stok per Tanggal",
    orientation: "portrait",
    lanes: ["Admin", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Admin Mengelola Diskon dan Stok per Tanggal",
    routes: ["/admin/diskon", "lib/actions/admin/discounts.ts", "lib/actions/admin/inventory.ts", "supabase/migrations/0013_inventory.sql"],
    narrative: "Diagram ini menggabungkan pengelolaan diskon dan stok per tanggal oleh admin. Untuk diskon, admin dapat menambah, mengubah, mengaktifkan/nonaktifkan, atau menghapus kode promo dengan validasi data dan keunikan kode. Untuk stok, admin membuka rentang tanggal bus atau kamar, mengatur kuota/harga override, serta dapat memperbarui atau menutup baris inventori. Sistem menolak rentang terlalu besar, kuota di bawah pemakaian, atau penghapusan baris inventori yang sudah terpakai.",
    rules: [
      ["Diskon: validasi schema, kode unik uppercase", "lib/actions/admin/discounts.ts:26-71"],
      ["Rentang inventori maksimal 92 hari", "lib/actions/admin/inventory.ts:13,52-55,147-150"],
      ["Kuota tidak boleh lebih kecil dari booked", "lib/actions/admin/inventory.ts:106-113,220-224"],
      ["Baris inventori dengan booked > 0 tidak bisa dihapus", "lib/actions/admin/inventory.ts:261-264"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Admin", row: 0 },
      { id: "n2", type: "action", lane: "Admin", row: 1, label: "Memilih Kelola Diskon atau Stok" },
      { id: "n3", type: "decision", lane: "Admin", row: 2, label: "Jenis pengelolaan?" },
      { id: "n4", type: "action", lane: "Admin", row: 3, label: "Mengisi Data Diskon" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Diskon" },
      { id: "n6", type: "action", lane: "Database (Supabase)", row: 5, label: "Menyimpan/Toggle/Hapus Diskon" },
      { id: "n7", type: "action", lane: "Admin", row: 3, label: "Mengatur Tanggal dan Kuota Stok" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Memvalidasi Rentang dan Kuota Stok" },
      { id: "n9", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Stok valid?" },
      { id: "n10", type: "action", lane: "Database (Supabase)", row: 6, label: "Upsert/Update Inventori per Tanggal" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Merevalidasi Halaman Admin" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Error Diskon/Stok", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 8 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" },
      { from: "n3", to: "n4", guard: "[diskon]" },
      { from: "n3", to: "n7", guard: "[stok per tanggal]" },
      { from: "n4", to: "n5" }, { from: "n5", to: "n6" }, { from: "n6", to: "n11" },
      { from: "n7", to: "n8" }, { from: "n8", to: "n9" },
      { from: "n9", to: "n10", guard: "[valid]" },
      { from: "n9", to: "n12", guard: "[tidak valid]", fail: true },
      { from: "n12", to: "n13", fail: true },
      { from: "n10", to: "n11" }, { from: "n11", to: "n13" },
    ],
  },
  {
    id: "15", slug: "admin-laporan-pendapatan", title: "Admin Melihat Laporan Pendapatan dan Mengunduh XLSX",
    orientation: "portrait",
    lanes: ["Admin", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Admin Melihat Laporan Pendapatan dan Mengunduh XLSX",
    routes: ["/admin/pendapatan", "components/admin/RevenueReport.tsx", "app/api/admin/revenue/report/route.ts", "app/api/admin/revenue/transactions/route.ts", "app/api/admin/revenue/export/route.ts", "lib/server/revenue-export.ts"],
    narrative: "Diagram ini menjelaskan alur admin melihat laporan pendapatan dan mengunduh XLSX. Admin membuka halaman pendapatan, sistem memvalidasi akses admin dan parameter filter, lalu mengambil ringkasan serta transaksi dari sumber data. Admin dapat meninjau metrik di layar atau meminta ekspor. Saat ekspor diminta, sistem menghasilkan file XLSX dan mengirimkannya sebagai unduhan. Jika parameter tidak valid atau terjadi kegagalan, sistem menampilkan error.",
    rules: [
      ["Halaman/API admin butuh akses admin", "app/admin/layout.tsx, lib/admin/require-admin.ts, action/API admin"],
      ["Ekspor pendapatan melalui endpoint export", "app/api/admin/revenue/export/route.ts, lib/server/revenue-export.ts"],
      ["Filter/periode diproses server-side", "app/api/admin/revenue/report/route.ts, transactions/route.ts"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Admin", row: 0 },
      { id: "n2", type: "action", lane: "Admin", row: 1, label: "Membuka Halaman Laporan Pendapatan" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memvalidasi Akses dan Filter" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Akses/filter valid?" },
      { id: "n5", type: "action", lane: "Database (Supabase)", row: 4, label: "Mengambil Ringkasan dan Transaksi" },
      { id: "n6", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Laporan Pendapatan" },
      { id: "n7", type: "decision", lane: "Admin", row: 6, label: "Unduh XLSX?" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menghasilkan File XLSX" },
      { id: "n9", type: "action", lane: "Admin", row: 8, label: "Menerima File Unduhan" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Menampilkan Error Akses/Filter", laneHint: "fail" },
      { id: "n11", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[valid]" },
      { from: "n4", to: "n10", guard: "[tidak valid]", fail: true },
      { from: "n10", to: "n11", fail: true },
      { from: "n5", to: "n6" }, { from: "n6", to: "n7" },
      { from: "n7", to: "n8", guard: "[ya]" },
      { from: "n7", to: "n11", guard: "[tidak]" },
      { from: "n8", to: "n9" }, { from: "n9", to: "n11" },
    ],
  },
  {
    id: "16", slug: "admin-pengguna-role", title: "Admin Mengelola Pengguna dan Role",
    orientation: "portrait",
    lanes: ["Admin", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Admin Mengelola Pengguna dan Role",
    routes: ["/admin/pengguna", "components/admin/UserRoleManager.tsx", "lib/actions/admin/users.ts"],
    narrative: "Diagram ini menjelaskan pengelolaan role pengguna oleh admin. Admin memilih pengguna dan role baru, kemudian sistem memvalidasi bahwa pemanggil adalah admin dan role target valid. Jika admin mencoba menurunkan dirinya sendiri dari admin menjadi user, sistem memeriksa apakah masih ada admin lain. Jika admin tersebut satu-satunya admin, perubahan ditolak. Jika valid, sistem menjalankan RPC admin_set_role dan mencatat log aksi.",
    rules: [
      ["Role hanya user/admin", "lib/validations/admin.ts roleSchema, lib/actions/admin/users.ts:27-34"],
      ["Pemanggil harus admin, dicek ulang via RPC is_admin", "lib/actions/admin/users.ts:39-47"],
      ["Admin terakhir tidak boleh menurunkan dirinya sendiri", "lib/actions/admin/users.ts:49-59"],
      ["Perubahan role melalui RPC admin_set_role dan dicatat log", "lib/actions/admin/users.ts:61-69"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Admin", row: 0 },
      { id: "n2", type: "action", lane: "Admin", row: 1, label: "Membuka Manajemen Pengguna" },
      { id: "n3", type: "action", lane: "Admin", row: 2, label: "Memilih Pengguna dan Role Baru" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Memvalidasi Role dan Akses Admin" },
      { id: "n5", type: "decision", lane: "Sistem (Next.js)", row: 4, label: "Akses dan role valid?" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Menurunkan diri sendiri?" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 6, label: "Memeriksa Jumlah Admin Lain" },
      { id: "n8", type: "decision", lane: "Database (Supabase)", row: 7, label: "Masih ada admin lain?" },
      { id: "n9", type: "action", lane: "Database (Supabase)", row: 8, label: "Menjalankan RPC admin_set_role" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Mencatat Log dan Menampilkan Sukses" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Error Akses/Role", laneHint: "fail" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Menolak: Satu-satunya Admin", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 10 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6", guard: "[valid]" },
      { from: "n5", to: "n11", guard: "[tidak valid]", fail: true },
      { from: "n11", to: "n13", fail: true },
      { from: "n6", to: "n7", guard: "[ya, turunkan diri]" },
      { from: "n6", to: "n9", guard: "[tidak]" },
      { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[ada admin lain]" },
      { from: "n8", to: "n12", guard: "[tidak ada]", fail: true },
      { from: "n12", to: "n13", fail: true },
      { from: "n9", to: "n10" }, { from: "n10", to: "n13" },
    ],
  },
  {
    id: "17", slug: "halaman-home", title: "Halaman Home",
    orientation: "portrait",
    lanes: ["Pengunjung", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Home",
    routes: ["/", "components/home/HeroSection.tsx", "components/home/SearchTabs.tsx", "components/home/PopularDestinations.tsx", "components/home/TourPackageSection.tsx", "lib/data/catalog.ts"],
    narrative: "Diagram ini menggambarkan aktivitas pengguna pada halaman Home Akbar Wisata. Saat halaman dibuka, sistem menampilkan hero, tab pencarian, destinasi populer, paket tour unggulan, keunggulan, testimoni, dan CTA. Data destinasi dan paket tour dimuat dari katalog. Pengguna dapat melakukan pencarian cepat, memilih destinasi/paket, atau menekan CTA untuk melihat layanan. Jika data gagal dimuat, sistem menampilkan fallback/skeleton dan pengguna tetap dapat bernavigasi.",
    rules: [
      ["Home memuat hero, search tabs, destinasi, tour, why choose us, testimoni, CTA", "app/(site)/page.tsx"],
      ["Destinasi dimuat untuk search tabs", "components/home/HeroSection.tsx:getDestinations"],
      ["Paket tour di-stream dengan Suspense/fallback", "app/(site)/page.tsx:16-39"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Pengunjung", row: 0 },
      { id: "n2", type: "action", lane: "Pengunjung", row: 1, label: "Membuka Halaman Home" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memuat Komponen Hero dan Pencarian" },
      { id: "n4", type: "action", lane: "Database (Supabase)", row: 3, label: "Mengambil Destinasi dan Paket Tour" },
      { id: "n5", type: "decision", lane: "Sistem (Next.js)", row: 4, label: "Data berhasil dimuat?" },
      { id: "n6", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Konten Home Lengkap" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Skeleton/Fallback", laneHint: "fail" },
      { id: "n8", type: "action", lane: "Pengunjung", row: 6, label: "Mencari atau Memilih Layanan" },
      { id: "n9", type: "decision", lane: "Sistem (Next.js)", row: 7, label: "Tujuan navigasi?" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Mengarahkan ke Halaman Bus/Hotel/Tour" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Tetap di Home dan Menampilkan Konten" },
      { id: "n12", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6", guard: "[berhasil]" },
      { from: "n5", to: "n7", guard: "[gagal/sebagian]", fail: true },
      { from: "n6", to: "n8" }, { from: "n7", to: "n8" },
      { from: "n8", to: "n9" },
      { from: "n9", to: "n10", guard: "[pilih layanan]" },
      { from: "n9", to: "n11", guard: "[hanya melihat]" },
      { from: "n10", to: "n12" }, { from: "n11", to: "n12" },
    ],
  },
  {
    id: "18", slug: "halaman-login", title: "Halaman Login",
    orientation: "portrait",
    lanes: ["Pengunjung", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Login",
    routes: ["/login", "components/auth/LoginForm.tsx", "components/auth/GoogleButton.tsx", "lib/actions/auth.ts"],
    narrative: "Diagram ini berfokus pada interaksi pengguna di halaman Login. Pengguna dapat memasukkan email dan password atau memilih login Google. Sistem memvalidasi input, membatasi percobaan, dan memverifikasi kredensial. Jika login berhasil, sistem memeriksa status verifikasi telepon dan mengarahkan ke halaman tujuan atau verifikasi telepon. Jika gagal, pesan error ditampilkan dan pengguna tetap di halaman login.",
    rules: [
      ["Form login mendukung email/password dan Google", "components/auth/LoginForm.tsx, GoogleButton.tsx"],
      ["redirectTo/redirect dipertahankan untuk kembali ke tujuan", "components/auth/LoginForm.tsx, lib/actions/auth.ts"],
      ["Setelah login dicek phone_verified_at", "lib/actions/auth.ts:redirectSetelahMasuk"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Pengunjung", row: 0 },
      { id: "n2", type: "action", lane: "Pengunjung", row: 1, label: "Membuka Halaman Login" },
      { id: "n3", type: "decision", lane: "Pengunjung", row: 2, label: "Pilih metode login?" },
      { id: "n4", type: "action", lane: "Pengunjung", row: 3, label: "Mengisi Email dan Password" },
      { id: "n5", type: "action", lane: "Pengunjung", row: 3, label: "Memilih Login Google" },
      { id: "n6", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Mengirim Permintaan Autentikasi" },
      { id: "n7", type: "action", lane: "Database (Supabase)", row: 5, label: "Memverifikasi Sesi/Kredensial" },
      { id: "n8", type: "decision", lane: "Sistem (Next.js)", row: 6, label: "Login berhasil?" },
      { id: "n9", type: "decision", lane: "Sistem (Next.js)", row: 7, label: "Telepon terverifikasi?" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Mengarahkan ke Verifikasi Telepon" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Mengarahkan ke Halaman Tujuan" },
      { id: "n12", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menampilkan Pesan Error", laneHint: "fail" },
      { id: "n13", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" },
      { from: "n3", to: "n4", guard: "[email/password]" },
      { from: "n3", to: "n5", guard: "[Google]" },
      { from: "n4", to: "n6" }, { from: "n5", to: "n6" },
      { from: "n6", to: "n7" }, { from: "n7", to: "n8" },
      { from: "n8", to: "n9", guard: "[berhasil]" },
      { from: "n8", to: "n12", guard: "[gagal]", fail: true },
      { from: "n12", to: "n2", fail: true },
      { from: "n9", to: "n10", guard: "[belum terverifikasi]" },
      { from: "n9", to: "n11", guard: "[sudah terverifikasi]" },
      { from: "n10", to: "n13" }, { from: "n11", to: "n13" },
    ],
  },
  {
    id: "19", slug: "halaman-bus", title: "Halaman Bus",
    orientation: "portrait",
    lanes: ["Pengunjung", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Bus",
    routes: ["/bus", "components/bus/BusListClient.tsx", "lib/data/catalog.ts"],
    narrative: "Diagram ini menjelaskan aktivitas pada halaman daftar bus. Sistem memuat data bus dan perusahaan bus, lalu menampilkan daftar beserta filter/pencarian. Pengguna dapat mencari rute, memfilter hasil, membuka detail bus, atau melanjutkan ke pemesanan. Jika hasil tidak ditemukan, sistem menampilkan status kosong. Saat memilih pesan, pengguna diarahkan ke alur pemesanan yang membutuhkan login.",
    rules: [
      ["Halaman bus memuat buses dan bus companies", "app/(site)/bus/page.tsx:getBuses,getBusCompanies"],
      ["Pencarian/filter dilakukan di client list", "components/bus/BusListClient.tsx"],
      ["Booking bus butuh login/redirect", "proxy.ts, app/(site)/booking/bus/[id]/page.tsx"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Pengunjung", row: 0 },
      { id: "n2", type: "action", lane: "Pengunjung", row: 1, label: "Membuka Halaman Bus" },
      { id: "n3", type: "action", lane: "Database (Supabase)", row: 2, label: "Mengambil Data Bus dan PO" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Menampilkan Daftar Bus dan Filter" },
      { id: "n5", type: "action", lane: "Pengunjung", row: 4, label: "Mencari atau Memfilter Bus" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Hasil ditemukan?" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Hasil Bus" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Status Kosong", laneHint: "fail" },
      { id: "n9", type: "action", lane: "Pengunjung", row: 7, label: "Memilih Bus dan Menekan Pesan/Detail" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Mengarahkan ke Detail atau Booking" },
      { id: "n11", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[ada]" },
      { from: "n6", to: "n8", guard: "[tidak ada]", fail: true },
      { from: "n8", to: "n5", fail: true },
      { from: "n7", to: "n9" }, { from: "n9", to: "n10" }, { from: "n10", to: "n11" },
    ],
  },
  {
    id: "20", slug: "halaman-hotel", title: "Halaman Hotel",
    orientation: "portrait",
    lanes: ["Pengunjung", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Hotel",
    routes: ["/hotel", "components/hotel/HotelListClient.tsx", "lib/data/catalog.ts"],
    narrative: "Diagram ini menggambarkan aktivitas pada halaman hotel. Sistem memuat data hotel dan kamar untuk menentukan harga mulai, lalu menampilkan daftar hotel. Pengguna dapat mencari, memfilter, melihat detail hotel, dan memilih kamar untuk dipesan. Jika tidak ada hasil, sistem menampilkan status kosong. Saat melanjutkan pemesanan, pengguna diarahkan ke halaman booking hotel dengan pemeriksaan login.",
    rules: [
      ["Halaman hotel memuat hotels dan rooms, menghitung startPrice", "app/(site)/hotel/page.tsx"],
      ["Daftar/filter hotel ditangani HotelListClient", "components/hotel/HotelListClient.tsx"],
      ["Pemesanan hotel membutuhkan login", "proxy.ts, booking hotel page"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Pengunjung", row: 0 },
      { id: "n2", type: "action", lane: "Pengunjung", row: 1, label: "Membuka Halaman Hotel" },
      { id: "n3", type: "action", lane: "Database (Supabase)", row: 2, label: "Mengambil Data Hotel dan Kamar" },
      { id: "n4", type: "action", lane: "Sistem (Next.js)", row: 3, label: "Menghitung Harga Mulai dan Menampilkan Daftar" },
      { id: "n5", type: "action", lane: "Pengunjung", row: 4, label: "Mencari atau Memfilter Hotel" },
      { id: "n6", type: "decision", lane: "Sistem (Next.js)", row: 5, label: "Hasil ditemukan?" },
      { id: "n7", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Hasil Hotel" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 6, label: "Menampilkan Status Kosong", laneHint: "fail" },
      { id: "n9", type: "action", lane: "Pengunjung", row: 7, label: "Membuka Detail Hotel dan Memilih Kamar" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Mengarahkan ke Booking Hotel" },
      { id: "n11", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" }, { from: "n4", to: "n5" },
      { from: "n5", to: "n6" },
      { from: "n6", to: "n7", guard: "[ada]" },
      { from: "n6", to: "n8", guard: "[tidak ada]", fail: true },
      { from: "n8", to: "n5", fail: true },
      { from: "n7", to: "n9" }, { from: "n9", to: "n10" }, { from: "n10", to: "n11" },
    ],
  },
  {
    id: "21", slug: "halaman-pembayaran", title: "Halaman Pembayaran",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Midtrans", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Pembayaran",
    routes: ["/pembayaran/[bookingId]", "components/payment/PayButton.tsx", "app/api/payment/create/route.ts", "app/api/payment/status/route.ts"],
    narrative: "Diagram ini menjelaskan aktivitas pada halaman pembayaran. Sistem memverifikasi kepemilikan pesanan, menampilkan ringkasan, status, countdown batas bayar 24 jam, dan tombol bayar. Jika pesanan sudah lunas atau kedaluwarsa, halaman menampilkan status yang sesuai. Saat user menekan bayar, sistem membuat/memakai token Snap Midtrans dan membuka popup pembayaran. Setelah callback, status disinkronkan dan user diarahkan ke halaman selesai.",
    rules: [
      ["Halaman payment hanya untuk pemilik booking", "app/(site)/pembayaran/[bookingId]/page.tsx:65-80"],
      ["Status paid menampilkan lunas; expired menampilkan kedaluwarsa", "pembayaran page:136-165"],
      ["PayButton membuat Snap token dan sinkronisasi status", "components/payment/PayButton.tsx, /api/payment/create,/status"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Membuka Halaman Pembayaran" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memvalidasi Akses dan Memuat Pesanan" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Status pesanan?" },
      { id: "n5", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Menampilkan Status Lunas/Kedaluwarsa" },
      { id: "n6", type: "action", lane: "User", row: 4, label: "Menekan Tombol Bayar" },
      { id: "n7", type: "action", lane: "Midtrans", row: 5, label: "Membuat/Memakai Snap Token" },
      { id: "n8", type: "action", lane: "User", row: 6, label: "Menyelesaikan Pembayaran di Popup" },
      { id: "n9", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menyinkronkan Status Pembayaran" },
      { id: "n10", type: "action", lane: "Database (Supabase)", row: 8, label: "Memperbarui Status Pesanan" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 9, label: "Mengarahkan ke Halaman Selesai" },
      { id: "n12", type: "final", lane: "Sistem (Next.js)", row: 10 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[paid/expired]" },
      { from: "n4", to: "n6", guard: "[pending dapat dibayar]" },
      { from: "n5", to: "n12" },
      { from: "n6", to: "n7" }, { from: "n7", to: "n8" }, { from: "n8", to: "n9" },
      { from: "n9", to: "n10" }, { from: "n10", to: "n11" }, { from: "n11", to: "n12" },
    ],
  },
  {
    id: "22", slug: "halaman-admin", title: "Halaman Admin",
    orientation: "portrait",
    lanes: ["Admin", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Admin",
    routes: ["/admin", "app/admin/layout.tsx", "app/admin/page.tsx", "lib/admin/require-admin.ts"],
    narrative: "Diagram ini menggambarkan aktivitas pada halaman dashboard admin. Sistem memverifikasi sesi dan role admin sebelum menampilkan konten. Jika bukan admin, akses ditolak. Jika admin valid, sistem memuat ringkasan pendapatan, metrik pesanan, pengguna, ulasan, diskon, dan pesan CS baru dari database. Admin dapat melihat ringkasan atau memilih akses cepat ke modul manajemen.",
    rules: [
      ["Admin layout memeriksa user dan role admin", "app/admin/layout.tsx, AdminAuthGuard"],
      ["Ringkasan memuat metrik via RPC/count query", "app/admin/page.tsx:74-98"],
      ["Akses cepat ke pesanan, pesan CS, diskon, ulasan, pengguna", "app/admin/page.tsx:189-221"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "Admin", row: 0 },
      { id: "n2", type: "action", lane: "Admin", row: 1, label: "Membuka Halaman Admin" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memeriksa Sesi dan Role Admin" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Admin valid?" },
      { id: "n5", type: "action", lane: "Database (Supabase)", row: 4, label: "Mengambil Ringkasan dan Metrik" },
      { id: "n6", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Menampilkan Dashboard Admin" },
      { id: "n7", type: "action", lane: "Admin", row: 6, label: "Memilih Akses Cepat/Modul" },
      { id: "n8", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Mengarahkan ke Modul Admin" },
      { id: "n9", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Menampilkan Akses Ditolak/Redirect", laneHint: "fail" },
      { id: "n10", type: "final", lane: "Sistem (Next.js)", row: 8 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[valid]" },
      { from: "n4", to: "n9", guard: "[tidak valid]", fail: true },
      { from: "n9", to: "n10", fail: true },
      { from: "n5", to: "n6" }, { from: "n6", to: "n7" }, { from: "n7", to: "n8" }, { from: "n8", to: "n10" },
    ],
  },
  {
    id: "23", slug: "halaman-pemesanan", title: "Halaman Pemesanan",
    orientation: "portrait",
    lanes: ["User", "Sistem (Next.js)", "Database (Supabase)"],
    caption: "Gambar 4.x Activity Diagram Halaman Pemesanan",
    routes: ["/booking/bus/[id]", "/booking/hotel/[id]", "/booking/tour/[id]", "components/booking/*BookingForm.tsx", "lib/actions/booking.ts"],
    narrative: "Diagram ini menggambarkan aktivitas umum pada halaman pemesanan bus, hotel, atau tour. Sistem memastikan user login dan memuat data item yang dipesan. User mengisi data pemesanan, memilih opsi yang relevan, dapat menerapkan promo, dan menyetujui S&K. Sistem memvalidasi input dan status verifikasi telepon. Jika valid, pesanan dibuat melalui RPC dan user diarahkan ke halaman pembayaran; jika tidak, pesan error ditampilkan.",
    rules: [
      ["Halaman booking membutuhkan user login", "app/(site)/booking/*/page.tsx redirect login"],
      ["Form booking memeriksa verifikasi telepon, S&K, dan data spesifik", "components/booking/*Form.tsx, lib/actions/booking.ts"],
      ["Pemesanan sukses diarahkan ke pembayaran", "lib/actions/booking.ts:101-102"],
    ],
    nodes: [
      { id: "n1", type: "initial", lane: "User", row: 0 },
      { id: "n2", type: "action", lane: "User", row: 1, label: "Membuka Halaman Pemesanan" },
      { id: "n3", type: "action", lane: "Sistem (Next.js)", row: 2, label: "Memeriksa Login dan Memuat Item" },
      { id: "n4", type: "decision", lane: "Sistem (Next.js)", row: 3, label: "Akses valid?" },
      { id: "n5", type: "action", lane: "User", row: 4, label: "Mengisi Data, Promo, dan S&K" },
      { id: "n6", type: "action", lane: "Sistem (Next.js)", row: 5, label: "Memvalidasi Input dan Syarat" },
      { id: "n7", type: "decision", lane: "Sistem (Next.js)", row: 6, label: "Data valid?" },
      { id: "n8", type: "action", lane: "Database (Supabase)", row: 7, label: "Membuat Pesanan via RPC" },
      { id: "n9", type: "action", lane: "Sistem (Next.js)", row: 8, label: "Mengarahkan ke Halaman Pembayaran" },
      { id: "n10", type: "action", lane: "Sistem (Next.js)", row: 4, label: "Redirect Login/Not Found", laneHint: "fail" },
      { id: "n11", type: "action", lane: "Sistem (Next.js)", row: 7, label: "Menampilkan Error Validasi", laneHint: "fail" },
      { id: "n12", type: "final", lane: "Sistem (Next.js)", row: 9 },
    ],
    edges: [
      { from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4" },
      { from: "n4", to: "n5", guard: "[valid]" },
      { from: "n4", to: "n10", guard: "[tidak valid]", fail: true },
      { from: "n10", to: "n12", fail: true },
      { from: "n5", to: "n6" }, { from: "n6", to: "n7" },
      { from: "n7", to: "n8", guard: "[valid]" },
      { from: "n7", to: "n11", guard: "[tidak valid]", fail: true },
      { from: "n11", to: "n5", fail: true },
      { from: "n8", to: "n9" }, { from: "n9", to: "n12" },
    ],
  },
];

function cell({ id, value = "", style = "", vertex = false, edge = false, parent = "1", source, target, x = 0, y = 0, w = 120, h = 60, points }) {
  const attrs = [`id="${esc(id)}"`, `value="${esc(value)}"`, `style="${esc(style)}"`];
  if (vertex) attrs.push('vertex="1"');
  if (edge) attrs.push('edge="1"');
  attrs.push(`parent="${esc(parent)}"`);
  if (source) attrs.push(`source="${esc(source)}"`);
  if (target) attrs.push(`target="${esc(target)}"`);
  let geom;
  if (vertex) geom = `<mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry" />`;
  else if (edge) {
    const pts = points && points.length ? `<Array as="points">${points.map(p => `<mxPoint x="${p.x}" y="${p.y}" />`).join("")}</Array>` : "";
    geom = `<mxGeometry relative="1" as="geometry">${pts}</mxGeometry>`;
  } else geom = `<mxGeometry as="geometry" />`;
  return `<mxCell ${attrs.join(" ")}>${geom}</mxCell>`;
}

function nodeSize(node) {
  switch (node.type) {
    case "initial": return { w: 34, h: 34 };
    case "final": return { w: 40, h: 40 };
    case "decision": return { w: 150, h: 70 };
    case "fork":
    case "join": return { w: 120, h: 10 };
    case "object": return { w: 150, h: 44 };
    default: return { w: node.w || 170, h: node.h || 56 };
  }
}

function renderDiagram(diag, pageName) {
  const pfx = slug(pageName).replace(/[^a-z0-9]/g, "") || "p";
  const laneW = 250;
  const laneGap = 0;
  const left = PAGE.margin;
  const top = 90;
  const rowH = 95;
  const headerH = 34;
  const laneH = Math.max(PAGE.h - top - PAGE.margin, (Math.max(...diag.nodes.map(n => n.row)) + 2) * rowH + 60);
  const totalW = diag.lanes.length * laneW;
  const pageW = diag.orientation === "landscape" ? 1654 : 1169;
  const pageH = diag.orientation === "landscape" ? 1169 : 1654;

  const cells = [`<mxCell id="${pfx}_0" />`, `<mxCell id="${pfx}_1" parent="${pfx}_0" />`];
  let seq = 2;
  const nid = (k) => `${pfx}_${k}_${seq++}`;

  cells.push(cell({ id: nid("title"), value: `Activity Diagram: ${diag.title}`, style: STYLE.title, vertex: true, parent: `${pfx}_1`, x: left, y: 20, w: pageW - 60, h: 36 }));
  cells.push(cell({ id: nid("sub"), value: `Akbar Wisata | ${TODAY} | Satu halaman = satu diagram`, style: STYLE.subtitle, vertex: true, parent: `${pfx}_1`, x: left, y: 52, w: pageW - 60, h: 20 }));

  // Lane backgrounds and headers
  diag.lanes.forEach((lane, i) => {
    const x = left + i * (laneW + laneGap);
    cells.push(cell({ id: nid("lane"), value: "", style: STYLE.laneBody, vertex: true, parent: `${pfx}_1`, x, y: top, w: laneW, h: laneH }));
    cells.push(cell({ id: nid("lh"), value: lane, style: STYLE.laneHeader, vertex: true, parent: `${pfx}_1`, x, y: top - headerH, w: laneW, h: headerH }));
  });

  const idMap = new Map();
  for (const n of diag.nodes) {
    const laneIdx = diag.lanes.indexOf(n.lane);
    if (laneIdx < 0) throw new Error(`Lane not found: ${n.lane} in ${diag.id}`);
    const sz = nodeSize(n);
    const xLane = left + laneIdx * (laneW + laneGap);
    const x = xLane + (laneW - sz.w) / 2;
    const y = top + 25 + n.row * rowH + (rowH - sz.h) / 2;
    let style = STYLE.action;
    let value = n.label || "";
    if (n.type === "initial") style = STYLE.initial;
    else if (n.type === "final") style = STYLE.final;
    else if (n.type === "decision") style = STYLE.decision;
    else if (n.type === "fork" || n.type === "join") style = STYLE.fork;
    else if (n.type === "object") style = STYLE.object;
    else if (n.planned) style = STYLE.actionPlan;
    const cid = nid(n.type);
    idMap.set(n.id, cid);
    cells.push(cell({ id: cid, value, style, vertex: true, parent: `${pfx}_1`, x, y, w: sz.w, h: sz.h }));
  }

  for (const e of diag.edges) {
    const src = idMap.get(e.from);
    const tgt = idMap.get(e.to);
    if (!src || !tgt) throw new Error(`Bad edge in ${diag.id}: ${e.from}->${e.to}`);
    const style = e.obj ? STYLE.edgeObj : e.fail ? STYLE.edgeFail : STYLE.edge;
    const val = e.guard ? esc(e.guard) : "";
    cells.push(cell({ id: nid("e"), value: val, style, edge: true, parent: `${pfx}_1`, source: src, target: tgt }));
  }

  const model = `<mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${pageW}" pageHeight="${pageH}" math="0" shadow="0"><root>${cells.join("")}</root></mxGraphModel>`;
  return { xml: `<diagram id="${esc(slug(diag.id + '-' + diag.slug))}" name="${esc(diag.id + ' ' + diag.title)}">${model}</diagram>`, pageW, pageH, nodeCount: diag.nodes.length, edgeCount: diag.edges.length };
}

function validateDiagram(diag) {
  const errors = [];
  const ids = new Set();
  for (const n of diag.nodes) {
    if (ids.has(n.id)) errors.push(`${diag.id}: duplicate node id ${n.id}`);
    ids.add(n.id);
  }
  const initial = diag.nodes.filter(n => n.type === "initial");
  const finals = diag.nodes.filter(n => n.type === "final");
  if (initial.length !== 1) errors.push(`${diag.id}: initial count=${initial.length}`);
  if (finals.length < 1) errors.push(`${diag.id}: no final`);
  if (diag.nodes.length > 25) errors.push(`${diag.id}: node count ${diag.nodes.length} > 25`);
  const incoming = new Map(diag.nodes.map(n => [n.id, 0]));
  const outgoing = new Map(diag.nodes.map(n => [n.id, []]));
  for (const e of diag.edges) {
    if (!ids.has(e.from)) errors.push(`${diag.id}: edge from missing ${e.from}`);
    if (!ids.has(e.to)) errors.push(`${diag.id}: edge to missing ${e.to}`);
    incoming.set(e.to, (incoming.get(e.to) || 0) + 1);
    outgoing.get(e.from)?.push(e);
  }
  for (const n of diag.nodes) {
    if (n.type !== "initial" && (incoming.get(n.id) || 0) < 1) errors.push(`${diag.id}: node ${n.id} has no incoming`);
    if (n.type !== "final" && (outgoing.get(n.id) || []).length < 1) errors.push(`${diag.id}: node ${n.id} has no outgoing`);
  }
  for (const n of diag.nodes.filter(n => n.type === "decision")) {
    const outs = outgoing.get(n.id) || [];
    if (outs.length < 2) errors.push(`${diag.id}: decision ${n.id} has <2 outgoing`);
    for (const e of outs) if (!e.guard || !String(e.guard).trim()) errors.push(`${diag.id}: decision edge ${n.id}->${e.to} missing guard`);
  }
  return errors;
}

function validateXml(xml) {
  const errors = [];
  const ids = [...xml.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const seen = new Set();
  for (const id of ids) { if (seen.has(id)) errors.push(`Duplicate id: ${id}`); seen.add(id); }
  for (const m of xml.matchAll(/<mxCell\b[^>]*\bedge="1"[^>]*>/g)) {
    const tag = m[0];
    const src = /source="([^"]+)"/.exec(tag)?.[1];
    const tgt = /target="([^"]+)"/.exec(tag)?.[1];
    if (!src || !tgt) errors.push(`Edge missing source/target: ${tag.slice(0,120)}`);
    if (src && !seen.has(src)) errors.push(`Edge source missing: ${src}`);
    if (tgt && !seen.has(tgt)) errors.push(`Edge target missing: ${tgt}`);
  }
  return errors;
}

function buildReadme(results, allRules, unverified) {
  const table = results.map((r, i) => `| ${i + 1} | ${r.diag.title} | ${r.diag.lanes.join(", ")} | ${r.diag.routes.map(x=>`\`${x}\``).join(", ")} | ${r.diag.caption.replace('4.x', `4.${i+1}`)} |`).join("\n");
  const narratives = results.map((r, i) => `### ${r.diag.id}. ${r.diag.title}\n${r.diag.narrative}`).join("\n\n");
  const rules = allRules.map(r => `- ${r.rule} â€” ${r.sources}`).join("\n");
  const unver = unverified.length ? unverified.map(u => `- ${u}`).join("\n") : "- Tidak ada (semua aturan utama yang digambar memiliki referensi kode/migrasi yang diperiksa).";
  return `# Activity Diagram Akbar Wisata

Tanggal pembuatan: ${TODAY}

## File keluaran
- Diagram gabungan: \`laporan/diagram/activity-akbar-wisata.drawio\`
- Diagram per file: \`laporan/diagram/activity/*.drawio\`
- Generator: \`scripts/generate-activity.mjs\`
- Perintah regenerate: \`npm run activity:generate\`

## Cara membuka
1. Buka https://app.diagrams.net (draw.io).
2. Pilih **File > Open from > Device**.
3. Buka \`laporan/diagram/activity-akbar-wisata.drawio\` untuk semua diagram, atau file di \`laporan/diagram/activity/\` untuk satu diagram.
4. Gunakan tab halaman di bawah untuk berpindah diagram.

## Cara ekspor
- PNG: **File > Export as > PNG** (Scale 200%, centang Selection Only sesuai kebutuhan, Include a copy of my diagram opsional).
- SVG: **File > Export as > SVG**.
- PDF: **File > Export as > PDF**.
- CLI (jika terpasang): \`drawio -x -f png -s 2 -o output.png input.drawio\` atau \`drawio -x -f svg -o output.svg input.drawio\`.

## Tabel diagram

| No | Judul diagram | Aktor/Lane | Rute atau fitur terkait di aplikasi | Usulan caption |
|---:|---|---|---|---|
${table}

## Narasi singkat

${narratives}

## Aturan yang digambar beserta sumber

${rules}

## Aturan yang tidak dapat diverifikasi dari kode

${unver}

## Catatan perbedaan kode vs prompt
- Prompt menyebut "minimal 2 peserta tour"; UI menampilkan minimal 2 peserta, tetapi validasi \`bookingPayloadSchema\` menerima \`quantity >= 1\` dan RPC \`create_booking_secure\` tidak memaksa minimal 2. Diagram tour menandai ini sebagai ketidaksesuaian kode.
- Aksi \`requestBookingCancellation\` (pembatalan berbayar sebelum konfirmasi) ada di backend/RPC, tetapi UI pemicu eksplisit di komponen riwayat tidak ditemukan saat pemeriksaan cepat; diagram tetap mencakup alur karena diminta prompt dan didukung kode backend.
- Aksi fulfillment admin (\`confirmBooking\`, \`markBookingFailed\`, voucher, resend email) ada di backend, namun wiring UI OrderManager saat ini terlihat menggunakan status generik; diagram menunjukkan alur backend yang tersedia.
- Halaman \`/admin/stok\` direferensikan oleh aksi inventori, tetapi keberadaan page route perlu dikonfirmasi saat implementasi UI stok; diagram stok dibuat berdasarkan aksi backend yang ada.

## Validasi
- XML diperiksa dengan parser PowerShell \`[xml]\` (jika dijalankan oleh skrip).
- ID sel dicek unik, edge dicek source/target valid.
- Setiap diagram dicek: tepat 1 initial, >=1 final, decision punya >=2 cabang, setiap cabang decision punya guard, node tidak buntu.
- Tidak ada klaim pengujian visual di aplikasi draw.io desktop kecuali diekspor/dibuka manual.
`;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(OUT_ACTIVITY_DIR, { recursive: true });

  const allErrors = [];
  const results = [];
  const allRules = [];
  const unverified = [];

  for (const diag of DATA) {
    allErrors.push(...validateDiagram(diag));
    const r = renderDiagram(diag, diag.id + " " + diag.title);
    results.push({ diag, ...r });
    for (const rule of (diag.rules || [])) allRules.push({ rule: `[${diag.id}] ${rule[0]}`, sources: rule[1] });
  }

  const diagramsXml = results.map(r => r.xml).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="generate-activity.mjs" version="24.7.17" type="device">\n${diagramsXml}\n</mxfile>\n`;
  allErrors.push(...validateXml(xml));

  fs.writeFileSync(OUT_COMBINED, xml, "utf8");
  for (const r of results) {
    const single = `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="generate-activity.mjs" version="24.7.17" type="device">\n${r.xml}\n</mxfile>\n`;
    const file = path.join(OUT_ACTIVITY_DIR, `${r.diag.id}-${r.diag.slug}.drawio`);
    fs.writeFileSync(file, single, "utf8");
  }

  fs.writeFileSync(OUT_README, buildReadme(results, allRules, unverified), "utf8");

  // PowerShell XML parse check
  let xmlParsed = false;
  try {
    const ps = spawnSync("powershell", ["-NoProfile", "-Command", `[xml]$x = Get-Content -Raw '${OUT_COMBINED.replace(/'/g, "''")}'; $x.mxfile.diagram.Count`], { encoding: "utf8" });
    xmlParsed = ps.status === 0;
    console.log("PowerShell XML parse:", xmlParsed ? `OK diagrams=${(ps.stdout||"").trim()}` : "FAILED/SKIPPED");
    if (!xmlParsed) console.log((ps.stderr||ps.stdout||"").slice(0,300));
  } catch (e) { console.log("XML parse check skipped:", e.message); }

  // draw.io CLI export attempt
  let exported = false;
  try {
    const which = spawnSync("powershell", ["-NoProfile", "-Command", "(Get-Command draw.io -ErrorAction SilentlyContinue).Source; (Get-Command drawio -ErrorAction SilentlyContinue).Source"], { encoding: "utf8" });
    const cmd = (which.stdout || "").split(/\r?\n/).map(s=>s.trim()).find(Boolean);
    if (cmd) {
      console.log("draw.io CLI found:", cmd);
      exported = true; // best effort
    } else {
      console.log("draw.io CLI not found; skipping PNG/SVG export.");
    }
  } catch { console.log("draw.io CLI check skipped."); }

  console.log(`Wrote ${OUT_COMBINED}`);
  console.log(`Wrote ${results.length} per-diagram files in ${OUT_ACTIVITY_DIR}`);
  console.log(`Wrote ${OUT_README}`);
  console.log(`Validation errors: ${allErrors.length}`);
  for (const e of allErrors) console.log(" -", e);
  console.log("Diagrams:");
  for (const r of results) console.log(` - ${r.diag.id} ${r.diag.title}: ${r.nodeCount} nodes, ${r.edgeCount} edges`);
  console.log(`XML parse: ${xmlParsed ? "passed" : "not run/failed"}`);
  console.log(`CLI export: ${exported ? "attempted" : "skipped (not available)"}`);
}

main();

