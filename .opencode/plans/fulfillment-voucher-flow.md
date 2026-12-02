# Rencana: Alur Pemenuhan Manual (Bus & Hotel) — Akbar Wisata

## Konteks hasil riset (fakta kunci)

- Migrasi ada: 0001–0003, 0006–0010 (0004/0005 kosong, sengaja). **Nomor berikutnya: 0011.**
- `setup_all.sql` adalah gabungan tempel per-bagian (BAGIAN 1/5 … 10/10) → tambah bagian baru di akhir.
- Pembayaran sukses saat ini: `lib/payment/sync.ts:applyPaymentUpdate` set `payment_status='paid'`, `paid_at`, dan **`status='dikonfirmasi'`** (untuk semua tipe). Webhook + status-sync memakai service role.
- **Tidak ada stok**: `buses.total_seats` & `rooms.stock` hanya tampilan; kursi disimpan di `bookings.details->seats` (JSONB), tidak ada validasi/lock.
- Bookings: user hanya punya GRANT SELECT (0006); tulis via RPC SECURITY DEFINER atau RLS admin. Trigger guard `trg_bookings_payment_guard` (0007) memblokir user non-admin mengubah kolom pembayaran/status; `trg_bookings_pickup_guard` (0009).
- `admin_logs` + pola `requireAdminActionContext()` + `logAdminAction()` sudah ada dan wajib dipakai ulang.
- Admin UI: `OrderManager` + `DataTable` + `StatusBadge` + `ConfirmDialog` + `FormModal` + toast bahasa Indonesia; badge sidebar mengikuti pola `newCsCount` di `AdminShell`/`app/admin/layout.tsx`.
- Next.js **16.4.1**: `params`/`searchParams` = Promise, `cookies()` async, `proxy.ts` (bukan middleware), `use cache`, `export const instant = false`. Route handler pola `app/api/payment/*` sudah ada.
- Belum ada: email lib, pdf/qr lib, halaman legal, terms checkbox, kolom refund, tabel inventori, bucket vouchers.
- `midtrans-client@1.4.3` punya `core.transaction.refund(orderId, param)`, `refundDirect`, `cancel`.
- Tema: Tailwind v4 `@theme` di `globals.css` — `--color-primary: #14532d` (hijau tua), `primary-dark`, `accent`. Jangan diubah.

## Keputusan desain (menyesuaikan spesifikasi)

1. **Semantik `status` vs `fulfillment_status` (bus & hotel)**: saat bayar sukses → `status` tetap `'pending'`, `fulfillment_status='menunggu_konfirmasi'`. Saat admin konfirmasi → `status='dikonfirmasi'` + `fulfillment='terkonfirmasi'`. Gagal/dibatalkan → `status='dibatalkan'`. Selesai → dua-duanya `selesai`. **Tour tetap alur lama** (bayar → `status='dikonfirmasi'`), tapi `fulfillment_status` ikut diset `'terkonfirmasi'` agar konsisten; tour tidak muncul di antrean konfirmasi.
   - Konsekuensi: pendapatan dashboard & gating ulasan harus berbasis `payment_status='paid'` juga (perbaiki `PAID_STATUSES` di `app/admin/page.tsx`).
2. **Antrean konfirmasi = perluasan `/admin/pesanan`** (tab), bukan halaman baru — sesuai opsi di spesifikasi.
3. **Idempotensi konfirmasi**: UPDATE bersyarat `WHERE fulfillment_status='menunggu_konfirmasi' AND payment_status='paid'` + cek rowcount; pembebasan stok pakai flag `inventory_released` under row lock (RPC) → aman dobel-klik/gagal-kirim-email.
4. **Email**: Resend via `lib/email.ts` (abstraksi); key kosong → log + `skipped`, tidak crash. Trigger kirim dari server (webhook, action admin, cron).
5. **Voucher PDF**: generate on-demand disimpan ke bucket privat `vouchers` (pdf-lib + qrcode); unduh pelanggan = signed URL pendek (300 dtk) dibuat **server** setelah cek kepemilikan + `terkonfirmasi`. Tidak pernah URL publik permanen.
6. **Upload file mitra**: browser admin upload langsung ke bucket (RLS `is_admin()` pola `admin-uploads`), server action menyimpan baris metadata — menghindari limit body server action.
7. **Refund**: kolom `refund_status/diag/rekening` di bookings; proses via `core.transaction.refund`, fallback "refund manual" (admin isi rekening tujuan). Stok dikembalikan via RPC idempoten.
8. **Konfigurasi terpusat**: pindahkan kontak/URL/legal ke `lib/site-config.ts`; `lib/constants.ts` re-export agar tidak merusak impor lama.

---

## Fase A — Migrasi database (0011–0014) + setup_all.sql

Semua idempotent (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS`), GRANT eksplisit, RLS lengkap. Tidak menyentuh migrasi lama.

### `supabase/migrations/0011_fulfillment_vouchers.sql`
- `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS`:
  - `fulfillment_status text NOT NULL DEFAULT 'menunggu_konfirmasi'` + CHECK `'menunggu_konfirmasi','terkonfirmasi','gagal','dibatalkan','selesai'`
  - `partner_name text`, `partner_booking_code text`, `admin_notes text`, `confirmed_at timestamptz`, `confirmed_by uuid REFERENCES profiles(id) ON DELETE SET NULL`
  - `terms_accepted boolean NOT NULL DEFAULT false`, `terms_accepted_at timestamptz`
- `CREATE TABLE IF NOT EXISTS booking_vouchers`:
  - `id uuid PK default gen_random_uuid()`, `booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE`, `file_path text NOT NULL`, `file_name text NOT NULL`, `voucher_code text`, `created_by uuid REFERENCES profiles(id)`, `created_at timestamptz NOT NULL default now()`
  - Index `idx_booking_vouchers_booking_id`.
- Index bookings: `idx_bookings_fulfillment ON (fulfillment_status, payment_status)`.
- Trigger `trg_bookings_fulfillment_guard` → `enforce_booking_fulfillment_guard()` (pola 0007): user authenticated non-admin diblok mengubah `fulfillment_status, partner_name, partner_booking_code, admin_notes, confirmed_at, confirmed_by, terms_accepted, terms_accepted_at` — **kecuali** pemilik melakukan transisi cancel: `status pending→dibatalkan`, `fulfillment menunggu_konfirmasi→dibatalkan`, kolom lain tak berubah (karve-out sama seperti payment guard).
- Bucket **privat** `vouchers` (`public=false`) + policy storage.objects:
  - INSERT/UPDATE/DELETE TO authenticated `WITH CHECK/USING (bucket_id='vouchers' AND public.is_admin())`
  - **Tidak ada** SELECT policy untuk user (unduh hanya via signed URL server/service-role).
- RLS `booking_vouchers`: owner SELECT (join bookings milik sendiri); admin ALL (`is_admin()`). GRANT: `SELECT TO authenticated`, `SELECT, INSERT, UPDATE, DELETE TO authenticated` (ditulis admin via user client, dibatasi RLS).
- Catatan: GRANT bookings lama tetap (user sudah tidak punya policy tulis) — trigger jadi lapis pengaman kolom fulfillment.

### `supabase/migrations/0012_email_logs.sql`
- `CREATE TABLE IF NOT EXISTS email_logs`:
  - `id uuid PK`, `booking_id uuid REFERENCES bookings(id) ON DELETE CASCADE`, `template text NOT NULL` CHECK `('pembayaran_diterima','pesanan_terkonfirmasi','pesanan_gagal','pesanan_dibatalkan')`, `to_email text NOT NULL`, `status text NOT NULL` CHECK `('sent','failed','skipped')`, `error text`, `created_at timestamptz default now()`
  - Index `idx_email_logs_booking_id`.
- RLS: hanya admin SELECT. GRANT `SELECT TO authenticated` (tulis via service role). Tidak ada INSERT grant untuk user.

### `supabase/migrations/0013_inventory.sql`
- `CREATE TABLE IF NOT EXISTS bus_inventory`:
  - `id uuid PK`, `bus_id uuid NOT NULL REFERENCES buses(id) ON DELETE CASCADE`, `travel_date date NOT NULL`, `seats_total integer NOT NULL CHECK (seats_total>=0)`, `seats_booked integer NOT NULL DEFAULT 0 CHECK (seats_booked>=0)`, `is_open boolean NOT NULL DEFAULT true`, `created_at/updated_at`, `UNIQUE (bus_id, travel_date)`
- `CREATE TABLE IF NOT EXISTS room_inventory`:
  - `room_id uuid REFERENCES rooms(id) ON DELETE CASCADE`, `stay_date date`, `rooms_total`, `rooms_booked`, `price_override integer NULL CHECK (price_override>=0)`, `is_open`, `UNIQUE (room_id, stay_date)`
- RLS: SELECT publik `USING (true)` (sisa kursi/kamar tampil ke pelanggan); tulis hanya admin (policy `is_admin()` FOR ALL). GRANT `SELECT TO anon, authenticated` + `SELECT, INSERT, UPDATE, DELETE TO authenticated`.
- `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS inventory_released boolean NOT NULL DEFAULT false`.
- **`CREATE OR REPLACE create_booking_secure`** (tanda tangan sama — 7 argumen):
  - **bus**: ambil kursi terpilih dari `p_details->'seats'` (wajib ≥1 & ≤ quantity); `SELECT ... FROM bus_inventory WHERE bus_id=... AND travel_date=p_start_date FOR UPDATE`; baris tidak ada → `RAISE 'Tanggal keberangkatan bus ini belum dibuka.'`; `seats_booked + qty > seats_total` → `'Kursi tidak mencukupi untuk tanggal tersebut.'`; cek konflik nomor kursi di bawah lock: `EXISTS (bookings WHERE type='bus' AND item_id=... AND start_date=... AND status='pending' AND payment_status IN ('unpaid','paid') AND details->'seats' ?| ARRAY[kursi...])` → `'Kursi nomor X sudah dipesan orang lain.'`; INSERT booking (kolom `terms_accepted` diisi dari `p_details->>'accept_terms'='true'` + `terms_accepted_at=now()`); `UPDATE bus_inventory SET seats_booked = seats_booked + qty`.
  - **hotel**: `room_id` dari details; iterasi tiap malam `[check_in, check_out)`; lock `room_inventory` per tanggal `FOR UPDATE`; baris hilang → `'Tanggal menginap di hotel ini belum dibuka.'`; penuh → `'Kamar tidak mencukupi untuk tanggal ...'`; subtotal per malam pakai `COALESCE(price_override, price_per_night)`; setelah semua lock lolos → INSERT booking + UPDATE tiap malam `rooms_booked += qty` (qty = jumlah kamar).
  - **tour**: tidak berubah (tambahkan saja set `terms_accepted`).
- **`CREATE OR REPLACE release_booking_inventory(p_booking_id uuid) RETURNS boolean`** (SECURITY DEFINER, cek `is_admin()` OR service/auth.uid() IS NULL OR pemilik — dipanggil dari cron service-role & action admin):
  - Lock baris booking `FOR UPDATE`; kalau `inventory_released` sudah true → return true (idempoten); keluarkan stok (bus: `seats_booked = GREATEST(seats_booked - quantity, 0)`; hotel: loop malam dari details `room_id` + tanggal); set `inventory_released=true`.
- **`CREATE OR REPLACE cancel_own_booking`**: pertahankan perilaku lama (owner + `status='pending'` + belum bayar) + set `fulfillment_status='dibatalkan'` (bus/hotel) + panggil `release_booking_inventory`.
- GRANT EXECUTE: `release_booking_inventory` → `authenticated, service_role`; `create_booking_secure` tetap `authenticated`.

### `supabase/migrations/0014_refunds.sql`
- `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS`:
  - `refund_status text NULL` CHECK `('diajukan','diproses','selesai','manual')`
  - `refund_reason text` (alasan customer/gagal), `refund_notes text` (catatan admin), `refund_account text` (rekening tujuan manual), `refunded_at timestamptz`
  - Index `idx_bookings_refund_status ON (refund_status) WHERE refund_status IS NOT NULL`.
- **`CREATE OR REPLACE cancel_booking_request(p_booking_id uuid, p_reason text DEFAULT NULL) RETURNS boolean`** (SECURITY DEFINER):
  - Owner only; lock booking; izinkan bila (`payment_status='paid'` dan `fulfillment_status='menunggu_konfirmasi'`) atau (unpaid pending — delegasikan ke logika cancel lama); set `status='dibatalkan'`, `fulfillment_status='dibatalkan'`, `refund_status = CASE WHEN paid THEN 'diajukan' ELSE NULL END`, `refund_reason`; panggil `release_booking_inventory`; tolak bila sudah `terkonfirmasi`/`selesai` dengan pesan Indonesia.
  - GRANT EXECUTE → `authenticated`.
- (Tidak ada kolom baru untuk stok di fase ini — sudah di 0013.)

### `supabase/setup_all.sql`
- Tambah komentar urutan di header + **BAGIAN 11/11 … 14/11** (isi identik 0011–0014) di akhir file, mengikuti gaya bagian 9/9 & 10/10.

---

## Fase B — Types, util, konfigurasi, dependensi

- `package.json`: tambah dependensi `resend`, `pdf-lib`, `qrcode`; dev `@types/qrcode`.
- `types/database.ts`:
  - Union baru: `FulfillmentStatus`, `RefundStatus`, `EmailTemplate`, `EmailLogStatus`.
  - Tabel baru: `booking_vouchers`, `email_logs`, `bus_inventory`, `room_inventory` (Row/Insert/Update).
  - Kolom baru bookings (fulfillment, partner, terms, refund, `inventory_released`).
  - Functions: `release_booking_inventory`, `cancel_booking_request` (create_booking_secure tetap).
- `types/index.ts`: alias tipe `Booking`, `BookingVoucher`, dll. (ikuti pola yang ada).
- `lib/utils.ts`: tambah `fulfillmentStatusLabel()` (map ke teks ramah: "Pembayaran diterima, menunggu konfirmasi mitra" / "Terkonfirmasi" / "Gagal, refund diproses" / "Dibatalkan" / "Selesai") dan `refundStatusLabel()`. Perbaiki `PAID_STATUSES`/pendapatan di admin memakai `payment_status`.
- **`lib/site-config.ts` (baru)**: `SITE_URL` (fallback `NEXT_PUBLIC_SITE_URL`), kontak (email/WA/alamat), `LEGAL_LINKS`, `BUSINESS_RULES` (mis. `KONFIRMASI_MAKSIMAL_JAM = 24`, kebijakan refund ringkas). `lib/constants.ts` diubah jadi re-export dari site-config (impor lama tetap hidup); FOOTER/legal links memakai site-config.
- `.env.example`: tambah placeholder (tanpa nilai asli):
  - `RESEND_API_KEY=`, `EMAIL_FROM="Akbar Wisata <no-reply@domain-anda.com>"`, `CRON_SECRET=` (NEXT_PUBLIC_SITE_URL sudah ada). **Tidak membaca/mencetak `.env.local`.**

---

## Fase C — Status pemenuhan & payment sync

- `lib/payment/sync.ts:applyPaymentUpdate`:
  - Saat `paymentStatus==='paid'`: bus/hotel → `status` tetap `booking.status` (pending), set `fulfillment_status='menunggu_konfirmasi'` **hanya bila belum pernah paid** (`!booking.paid_at`); tour → perilaku lama `status='dikonfirmasi'` + `fulfillment_status='terkonfirmasi'`.
  - Setelah update sukses dan transisi paid baru (`paid_at` baru di-set): kirim email `pembayaran_diterima` (fire-and-forget try/catch → email_logs), **tanpa menggagalkan webhook**.
- `lib/utils.ts` / UI pelanggan: `BookingCard`, `/pembayaran/[id]`, `/pembayaran/[id]/selesai` menampilkan badge `fulfillmentStatusLabel` + kode booking (`order_id`/`partner_booking_code`) dengan tombol salin (`navigator.clipboard`, pola yang sudah ada di kolom Titik Jemput).
- **Tombol "Unduh Voucher"** di `BookingCard` (dan halaman selesai) bila `fulfillment_status==='terkonfirmasi'` → arahkan ke `GET /api/voucher/[bookingId]`.
- Gate ulasan tetap `status IN ('dikonfirmasi','selesai')` (review hanya setelah konfirmasi mitra — otomatis benar dengan keputusan #1).

---

## Fase D — Voucher (storage privat + PDF + unduh)

- `lib/voucher.ts` (baru):
  - `generateVoucherPdf(booking, profile, voucherCode)` → pdf-lib A6/A5 landscape: header hijau tua `#14532d`, nama pelanggan, kode booking (`order_id`), detail bus (PO, rute, jam, kursi, penumpang) atau hotel (nama hotel/kamar, check-in/out, malam, kamar), tanggal, jumlah bayar, `partner_booking_code`, QR (`qrcode.toBuffer`) berisi kode booking; footer "Voucher diterbitkan Akbar Wisata".
  - `uploadVoucherFile(bookingId, bytes, fileName, createdBy)` → upload ke `vouchers/{bookingId}/{ts}-{slug}` via service client + insert `booking_vouchers` (voucher_code = kode konfirmasi mitra / kode booking).
- `lib/actions/admin/fulfillment.ts` (baru, `"use server"`), semua pakai `requireAdminActionContext()` + `logAdminAction` + idempoten:
  - `confirmBooking(input)`: validasi zod (`booking_id`, `partner_name` wajib, `partner_booking_code` wajib, `generate_voucher: boolean`, opsional `notes`); cek booking `payment_status='paid'` + `fulfillment='menunggu_konfirmasi'` (rowcount, kalau 0 → "sudah diproses"); update `status='dikonfirmasi'`, `fulfillment='terkonfirmasi'`, partner fields, `confirmed_at/by`; generate voucher bila diminta; kirim email `pesanan_terkonfirmasi`; revalidate `/admin/pesanan`, `/riwayat`.
  - `markBookingFailed(input)`: wajib `reason` (min 10 char); set `fulfillment='gagal'`, `status='dibatalkan'`, `refund_status='diproses'`, `refund_reason`; `release_booking_inventory` via RPC; email `pesanan_gagal`.
  - `uploadVoucherManual(formData)`: admin upload via browser ke bucket (pola `ImageUploader`) lalu action simpan metadata `booking_vouchers` + validasi prefix path `vouchers/{bookingId}/` + admin_logs.
  - `generateVoucherForBooking(bookingId)`: generate + upload (dipanggil dari confirm & tombol terpisah).
- `app/api/voucher/[bookingId]/route.ts` (GET): `type Params = Promise<{bookingId}>`; auth via server client; booking milik user; `fulfillment_status==='terkonfirmasi'`; ambil baris voucher terbaru; service client `createSignedUrl(file_path, 300)`; `NextResponse.redirect(signedUrl)`. Tanpa voucher → 404 JSON pesan Indonesia. Tidak pernah `getPublicUrl`.
- `components/admin/StatusBadge.tsx`: tambah `FulfillmentStatusBadge` (variant: warning/info/danger/secondary/success) dan `RefundStatusBadge`.
- Panel detail (lihat Fase G) memuat daftar `booking_vouchers` + tombol Generate/Unggah.

---

## Fase E — Email (Resend + templates + email_logs)

- `lib/email.ts` (baru):
  - `sendBookingEmail({ bookingId, template, to, data })`: baca `RESEND_API_KEY`/`EMAIL_FROM`; kosong → insert email_logs `status='skipped'` + `console.warn`, return tanpa throw; Resend via `resend.emails.send` (dynamic import aman); hasil → insert email_logs (`sent`/`failed` + error message). Selalu try/catch.
- `lib/email/templates.ts`: 4 template HTML sederhana (layout hijau tua `#14532d`, Poppins/system font, bahasa Indonesia, tanpa data sensitif berlebih):
  - (a) pembayaran diterima — "menunggu konfirmasi mitra (maks. 1×24 jam)"
  - (b) pesanan terkonfirmasi — detail + kode mitra + **tombol "Lihat / Unduh Voucher"** → `${SITE_URL}/riwayat` (link halaman, bukan lampiran)
  - (c) pesanan gagal — alasan (jika boleh ditampilkan) + info refund diproses
  - (d) pesanan dibatalkan — info stok/refund mengikuti status
- Panggilan pengiriman:
  - webhook/sync (paid) → (a)
  - `confirmBooking` → (b)
  - `markBookingFailed` → (c)
  - cancel pelanggan (paid & menunggu konfirmasi) & cron expire → (d)
- Riwayat email: query `email_logs` di panel detail admin + tombol **"Kirim Ulang"** → server action `resendBookingEmail(bookingId, template)` (admin, log admin_logs, kirim ulang tanpa mengunci UI).

---

## Fase F — Stok per tanggal (RPC sudah di 0013) + cron + UI

- **`app/api/cron/expire-bookings/route.ts`** (POST/GET):
  - Cek `authorization === Bearer ${process.env.CRON_SECRET}` (401 bila salah/kosong).
  - Service role: ambil `status='pending' AND payment_status='unpaid' AND payment_expires_at < now()` (limit 100, select kolom perlu saja); per baris: `payment_status='expired'`, `status='dibatalkan'`, `fulfillment_status='dibatalkan'` (bus/hotel), RPC `release_booking_inventory`, email (d); jawab `{ processed, errors }`.
  - Catatan di laporan: jadwalkan di Vercel → `vercel.json` `"crons": [{ "path": "/api/cron/expire-bookings", "schedule": "*/15 * * * *" }]` (file baru, opsional tapi disertakan) + penjelasan CRON_SECRET di env.
- `lib/actions/admin/inventory.ts` (baru): semua admin + admin_logs:
  - `openBusDates({ bus_id, from, to, seats_total })` — upsert massal baris `bus_inventory` (`is_open=true`, hanya set `seats_total` bila baris baru atau admin ubah eksplisit), rentang maks 92 hari.
  - `updateBusInventoryRow(id, { seats_total?, is_open? })` — tolak `seats_total < seats_booked`.
  - `openRoomDates({ room_id, from, to, rooms_total, price_override? })` / `updateRoomInventoryRow` — serupa.
- `app/admin/stok/page.tsx` + `components/admin/StockManager.tsx` (client):
  - Pilih tipe (Bus/Kamar) + item (Select bus / room dari data server); tampilan "Terpakai/Total".
  - Form bulk: tanggal mulai–selesai + kuota (+ harga khusus untuk kamar) → tombol "Buka Tanggal".
  - `DataTable` baris tanggal: terpakai/total, badge buka/tutup, aksi Tutup/Buka, Edit (FormModal: kuota, harga override).
  - Toast Indonesia, ConfirmDialog untuk tutup tanggal yang masih ada terpakai.
- **Sisi pelanggan**:
  - RPC baca (di 0013 atau 0014): `get_bus_availability(p_bus_id uuid, p_date date) RETURNS jsonb` → `{ opened, seats_remaining, seats_taken[] }` (kursi dari inventory + gabungan `details->seats` booking valid unpaid/paid); `get_room_availability(p_room_id uuid, p_checkin date, p_checkout date) RETURNS jsonb` → per-malam `{ date, opened, rooms_remaining, price }`. GRANT execute `anon, authenticated`.
  - `components/booking/BusBookingForm.tsx`: useMemo fetch availability saat tanggal berubah (client `supabase.rpc`); render kursi terisi (disabled, variant outline abu) vs tersedia; label "Sisa X dari Y kursi"; tanggal belum dibuka/penuh → DatePicker tetap pilih tapi validasi `canSubmit` false + pesan; **server tetap penentu** (RPC create_booking_secure).
  - `components/booking/HotelBookingForm.tsx`: cek rentang via `get_room_availability`; tampilkan "Sisa kamar terkecil antar malam: N"; blok submit bila ada malam belum dibuka/penuh; tampilkan harga per malam (price_override) di ringkasan bila berbeda.
  - Catatan di halaman `bus/[id]` & `hotel/[id]`: "Jadwal dan harga dikonfirmasi mitra sebelum pesanan berstatus terkonfirmasi." (data demo tidak ditemukan di kode — cukup tambah catatan ini).

---

## Fase G — Pembatalan pelanggan & refund admin

- **Pelanggan** (`components/booking/BookingCard.tsx` + `lib/actions/booking.ts`):
  - Tombol "Ajukan Pembatalan" bila `payment_status='paid'` dan `fulfillment_status='menunggu_konfirmasi'` (belum terkonfirmasi) → server action `requestBookingCancellation(bookingId, reason)` → RPC `cancel_booking_request` → toast sukses; listrik: stok dilepas, `refund_status='diajukan'`, email (d) dikirim.
  - Batalkan unpaid lama tetap `cancelBooking`/`cancel_own_booking` (kini ikut melepas stok).
  - Validasi server (RPC) — UI hanya penyaring.
- **Admin** di panel detail (server action `lib/actions/admin/fulfillment.ts` / `refunds.ts`):
  - Antrean: tab "Gagal/Refund" menampilkan `fulfillment='gagal'` atau `refund_status IN ('diajukan','diproses','manual')`.
  - `processRefund(input)`: `{ booking_id, action: 'proses_midtrans' | 'selesai_manual', refund_notes?, refund_account? }`:
    - Wajib booking `payment_status='paid'`; `requireAdminActionContext` + admin_logs.
    - `proses_midtrans`: panggil `core.transaction.refund(order_id, { reason, refund_amount: expectedGrossAmount })` (helper baru `lib/midtrans.ts: refundMidtransTransaction`, cek `midtransTransured()`); sukses → `payment_status='refunded'`, `refund_status='selesai'`, `refunded_at`, release stok (idempoten), email (c). Gagal/unsupported → kembalikan error + arahkan admin ke "Tandai refund manual".
    - `selesai_manual`: wajib `refund_account` + `refund_notes`; set `refund_status='selesai'` (atau `'manual'` lalu selesai — implementasi: set `'manual'` + `refunded_at` + catatan "refund manual dicatat; transfer dilakukan di luar Midtrans"), `payment_status` tetap (admin tandai sendiri) — keputsi: set `payment_status='refunded'` agar konsisten di riwayat, dengan catatan manual di `refund_notes`.
  - `markRefundProcessed(bookingId, notes)`: `refund_status='diproses'` (antrean "Sedang Diproses" sebelum eksekusi).
  - ConfirmDialog sebelum semua aksi berbahaya (konfirmasi, gagal, refund).

---

## Fase H — Dashboard admin: antrean + panel detail + badge

- `app/admin/pesanan/page.tsx`: fetch tambahan kolom (sudah `*`), siapkan hitungan antrean server-side (count `payment_status='paid' AND fulfillment='menunggu_konfirmasi'`) → pass ke OrderManager.
- `components/admin/OrderManager.tsx` (perluasan besar, pecah ke file tambahan bila perlu):
  - **Tabs** (pola Select/btn grup existing): "Perlu Diproses" (paid + menunggu_konfirmasi) · "Terkonfirmasi" · "Gagal/Refund" · "Semua"; badge jumlah per tab.
  - Kolom baru: FulfillmentStatusBadge, Mitra (partner_name + kode), Voucher (ikon "ada"/"belum"), Aksi (buka detail).
  - **Panel detail** (`components/admin/OrderDetailPanel.tsx`, gunakan `FormModal`/`Modal` size xl):
    - Data pelanggan (nama, email, HP), rincian pesanan (tipe, item, tanggal, jumlah, harga, diskon, pembayaran), titik jemput (tour), kode booking + partner.
    - Tombol **"Salin Ringkasan"** → `lib/fulfillment.ts:formatMitraSummary(booking)` (teks siap WhatsApp: "Halo {PO/hotel}, mohon konfirmasi pesanan…") + **"Buka WhatsApp"** → `https://wa.me/{nomorPelanggan}?text={encoded}` (nomor dari `profiles.phone`; bila kosong, nonaktifkan).
    - Form aksi (kondisional sesuai status): input partner_name, partner_booking_code (wajib), catatan admin; checkbox/dropdown "Generate voucher PDF" atau info upload; tombol "Konfirmasi Pesanan" (ConfirmDialog) · "Tandai Gagal" (FormModal dengan textarea alasan wajib) · "Proses Refund"/"Refund Manual" · "Kirim Ulang Email".
    - Riwayat email (email_logs) + daftar voucher (nama file, kode, tanggal) + link unduh admin via signed URL server action bila perlu.
  - Aksi existing (ubah status Select, hapus) dipertahankan tapi disembunyikan untuk jalur pemenuhan yang sudah diatur (atau tetap ada di tab Semua).
- `app/admin/layout.tsx` + `AdminShell.tsx`: hitung `pendingFulfillmentCount` (paid + menunggu_konfirmasi) → prop baru `pendingOrdersCount`; badge merah di item "/admin/pesanan" (pola `newCsCount`).
- `app/admin/page.tsx`: tambah StatCard **"Perlu Diproses"** (ikon ClipboardCheck, tone warning bila >0); ganti basis pendapatan ke `payment_status='paid'`; quick link ke `/admin/pesanan?tab=proses` (opsional via searchParams tab di OrderManager).
- `lib/actions/admin/bookings.ts` (existing): biarkan untuk jalur lama; aksi pemenuhan baru di file terpisah agar tidak bercampur.

---

## Fase I — Halaman legal, footer, checkbox S&K

- `components/shared/LegalLayout.tsx`: layout rapi (judul, "Terakhir diperbarui", banner kuning **"DRAFT — tinjau dengan ahli hukum sebelum rilis"**, konten children, max-width proza, spasi nyaman, tema netral + aksen hijau tua).
- `app/(site)/syarat-ketentuan/page.tsx`, `kebijakan-privasi/page.tsx`, `kebijakan-pembatalan/page.tsx`, `tentang-kami/page.tsx`, `cara-pemesanan/page.tsx` — draft isi berbahasa Indonesia:
  - Peran Akbar Wisata = perantara/agen (bukan operator PO/hotel).
  - Batas konfirmasi mitra maks. 1×24 jam setelah pembayaran.
  - Kondisi gagal konfirmasi → refund penuh diproses (estimasi hari kerja).
  - Pembatalan: gratis sebelum konfirmasi mitra; setelah konfirmasi mengikuti kebijakan mitra (mis. potongan/x hari H).
  - Data pribadi: apa yang dikumpulkan (identitas, kontak, perjalanan), tujuan (pemesanan & komunikasi), penyimpanan Supabase, tidak dijual ke pihak ketiga, hak akses/koreksi via CS.
  - Kontak resmi dari `lib/site-config.ts`.
- `components/layout/Footer.tsx`: tambah list "Legal" (Syarat & Ketentuan, Kebijakan Privasi, Kebijakan Pembatalan, Cara Pemesanan, Tentang Kami) di kolom yang ada (atau kolom tambahan pada grid).
- Checkout: checkbox **"Saya menyetujui Syarat & Ketentuan dan Kebijakan Pembatalan"** (link) di `BusBookingForm`, `HotelBookingForm`, `TourBookingForm`; payload `accept_terms: true`; `bookingPayloadSchema` → `accept_terms: z.literal(true, { message: "Anda harus menyetujui Syarat & Ketentuan" })`; RPC menyimpan `terms_accepted/accepted_at` dari details.
- Catatan mitra di halaman bus/hotel (Fase F).

---

## Fase J — Kualitas & verifikasi

- Skeleton: `/admin/stok` ikut pola loading bila perlu; form availability pakai state loading kecil (Spinner).
- Semua teks UI/toast/error RPC bahasa Indonesia; format `formatRupiah`/`formatTanggal`.
- Select kolom di query admin/riwayat (hindari `*` di query baru yang berat; yang lama boleh dipertahankan).
- Performa: index sudah di migrasi; halaman legal statis; email async (jangan block response webhook — kirim setelah update, try/catch).
- Keamanan: service role hanya di server; signed URL pendek; cek kepemilikan dua akun (uji manual); semua aksi admin re-check + admin_logs.
- **Jalankan `npm run lint` dan `npm run build` sampai bersih.**

---

## Daftar file

### Baru
| File | Isi |
|---|---|
| `supabase/migrations/0011_fulfillment_vouchers.sql` | kolom fulfillment + booking_vouchers + bucket vouchers + guard trigger |
| `supabase/migrations/0012_email_logs.sql` | email_logs |
| `supabase/migrations/0013_inventory.sql` | bus/room_inventory + create_booking_secure & cancel_own_booking & release_booking_inventory + RPC availability |
| `supabase/migrations/0014_refunds.sql` | kolom refund + cancel_booking_request |
| `lib/site-config.ts` | konfigurasi terpusat |
| `lib/email.ts`, `lib/email/templates.ts` | abstraction Resend + 4 template |
| `lib/voucher.ts` | PDF (pdf-lib + qrcode) + upload |
| `lib/fulfillment.ts` | formatRingkasanMitra, helper status |
| `lib/actions/admin/fulfillment.ts` | confirm, markFailed, voucher, resendEmail, refund |
| `lib/actions/admin/inventory.ts` | buka/tutup/kuota/harga tanggal |
| `lib/actions/admin/refund.ts` | (bisa digabung ke fulfillment.ts) processRefund, markRefundProcessed |
| `app/api/voucher/[bookingId]/route.ts` | signed URL unduh |
| `app/api/cron/expire-bookings/route.ts` | cron CRON_SECRET |
| `app/api/bus/[id]/availability/route.ts` | (opsional; bisa rpc langsung dari client) |
| `app/admin/stok/page.tsx`, `components/admin/StockManager.tsx` | manajemen inventori |
| `components/admin/OrderDetailPanel.tsx` | panel detail + aksi |
| `components/admin/FulfillmentActionForms.tsx` | form konfirmasi/gagal/refund (atau digabung panel) |
| `components/shared/LegalLayout.tsx` | layout halaman legal |
| `app/(site)/syarat-ketentuan/page.tsx` (+4 halaman legal lain) | draft legal |
| `vercel.json` | cron 15 menit (opsional, disertakan) |

### Diubah
| File | Perubahan |
|---|---|
| `supabase/setup_all.sql` | tambah BAGIAN 11–14 |
| `package.json` | resend, pdf-lib, qrcode (+@types/qrcode) |
| `.env.example` | RESEND_API_KEY, EMAIL_FROM, CRON_SECRET |
| `types/database.ts`, `types/index.ts` | tabel/kolom/fungsi/union baru |
| `lib/payment/sync.ts` | fulfillment + email paid |
| `lib/midtrans.ts` | `refundMidtransTransaction` |
| `lib/actions/booking.ts` | `requestBookingCancellation`, accept_terms |
| `lib/validations/booking.ts` | `accept_terms` literal(true) |
| `lib/utils.ts` | fulfillment/refund label |
| `lib/constants.ts` | re-export site-config |
| `components/admin/StatusBadge.tsx` | FulfillmentStatusBadge, RefundStatusBadge |
| `components/admin/OrderManager.tsx` | tab antrean, kolom, detail |
| `components/admin/AdminShell.tsx`, `app/admin/layout.tsx` | badge antrean sidebar |
| `app/admin/page.tsx` | StatCard perlu diproses + revenue paid-based |
| `app/(site)/riwayat/page.tsx`, `components/booking/BookingCard.tsx` | fulfillment label, unduh voucher, salin kode, ajukan batal |
| `app/(site)/pembayaran/[bookingId]/selesai/page.tsx` (+page.tsx bila perlu) | status pemenuhan + voucher |
| `components/booking/BusBookingForm.tsx` | kursi terisi + sisa + terms checkbox |
| `components/booking/HotelBookingForm.tsx` | availability per malam + terms |
| `components/booking/TourBookingForm.tsx` | terms checkbox |
| `app/(site)/bus/[id]/page.tsx`, `hotel/[id]/page.tsx` | catatan "Jadwal dan harga dikonfirmasi mitra" |
| `components/layout/Footer.tsx` | link legal |
| `lib/admin/log.ts` | (tidak perlu ubah — pakai apa adanya) |

---

## Instruksi untuk Anda setelah implementasi

### SQL (urut)
1. Jalankan `supabase/migrations/0011_fulfillment_vouchers.sql`
2. `0012_email_logs.sql`
3. `0013_inventory.sql`
4. `0014_refunds.sql`
   — atau tempel seluruh `supabase/setup_all.sql` baru (termasuk BAGIAN 11–14) pada project **baru**. Semua idempotent untuk project lama.

### Env (isi sendiri; jangan commit)
- `RESEND_API_KEY` (dashboard Resend), `EMAIL_FROM` (domain terverifikasi Resend), `CRON_SECRET` (string acak kuat), `NEXT_PUBLIC_SITE_URL` (sudah ada — pastikan benar untuk link email).

### Cron Vercel
- `vercel.json` disertakan: `"crons": [{"path": "/api/cron/expire-bookings","schedule":"*/15 * * * *"}]`. Atau Dashboard → Settings → Cron Jobs → tambah path yang sama. Set env `CRON_SECRET` di project Vercel. (Cron Vercel memakai GET; route menerima GET/POST dengan header `Authorization: Bearer $CRON_SECRET`.)

### Skenario uji
1. **Bayar bus sandbox**: booking bus (pilih kursi + tanggal yang sudah dibuka admin di /admin/stok) → bayar Snap sandbox → status jadi "Pembayaran diterima, menunggu konfirmasi mitra" (bukan terkonfirmasi), email (a) tercatat.
2. **Antrean admin**: login admin → badge sidebar & kartu "Perlu Diproses" naik; pesanan muncul di tab Perlu Diproses.
3. **Konfirmasi + voucher**: buka detail → salin ringkasan (WA) → isi mitra + kode → Konfirmasi (ConfirmDialog) → status Terkonfirmasi, voucher PDF ada, email (b) tercatat; konfirmasi ulang → ditolak "sudah diproses".
4. **Email + unduh**: customer terima email (b), buka /riwayat → tombol Unduh Voucher → signed URL bekerja; akun lain (bukan pemilik) → 404.
5. **Melebihi stok**: buka tanggal bus kuota 1; dua browser pesan 1 kursi sama → pemesan kedua ditolak ("sudah dipesan" / "tidak mencukupi"); pesan melebihi kuota → ditolak.
6. **Gagal + stok kembali**: admin Tandai Gagal (alasan wajib) → fulfillment Gagal, stok kursi/kamar kembali, email (c); customer bisa lihat label "Gagal, refund diproses"; admin proses refund (Midtrans sandbox atau manual + rekening) → payment_status refunded.
7. **Cron**: panggil `/api/cron/expire-bookings` dengan header benar/salah (200/401); booking unpaid lewat expiry → dibatalkan + stok kembali + email (d).

### Urutan pengerjaan (fase)
A (migrasi) → B (types/env/deps) → C (status sync) → D (voucher) → E (email) → F (stok+cron) → G (refund) → H (admin UI) → I (legal) → J (lint/build/laporan).
