# Rencana: Fitur Pembayaran Midtrans Snap (Sandbox) — Akbar Wisata

## Status riset (temuan penting)

- **Migrasi yang ada**: 0001 (schema), 0002 (grant), 0003 (OAuth profile), 0006 (admin/diskon/ulasan). 0004/0005 tidak ada — nomor berikutnya memang **0007**.
- **0006 sudah menyediakan** (jangan dibuat ulang): `profiles.role` + `is_admin()`, `bookings.discount_id/discount_amount/final_price` (NOT NULL DEFAULT 0), RPC `create_booking_secure`, `preview_discount`, `cancel_own_booking`; tabel `discounts`, `reviews`, `bus_companies`, `destinations`, `admin_logs`.
- **Proteksi booking di 0006**: policy `Bookings updatable by owner` sudah **DIHAPUS** (hanya admin boleh UPDATE via RLS) → user tak bisa mengubah kolom apa pun lewat client. Tapi `GRANT UPDATE` table-level dari 0002 masih melekat, sehingga trigger guard tetap diperlukan (lapis kedua, diminta spesifikasi).
- **`cancel_own_booking`** = SECURITY DEFINER (owner postgres, BYPASSRLS) mengubah `status` pending→dibatalkan — trigger guard harus mengizinkan transisi ini agar tombol "Batalkan" tidak rusak.
- **Kode pembayaran lama ada** (user memilih: ganti total): `lib/midtrans.ts` (fetch manual), `app/api/payment/route.ts`, `app/api/midtrans/notification/route.ts`, `components/booking/PayNowButton.tsx`, snap.js di `/riwayat`.
- **`proxy.ts`** (middleware Next 16) matcher sudah mengecualikan `api/*` → webhook otomatis bebas auth. Halaman login menerima `redirect` dan `redirectTo`.
- **`midtrans-client@1.4.3`**: tanpa tipe TS (perlu `.d.ts` lokal). API: `new Snap({isProduction, serverKey, clientKey})`, `snap.createTransaction(param)` → `{token, redirect_url}`, `core.transaction.status(orderId)`.
- **`.env.example` sudah berisi** keempat placeholder yang diminta (tidak perlu diubah). `lib/supabase/admin.ts` sudah ada (service role, server-only) — tidak dibuat ulang.
- Baseline bersih: `tsc --noEmit` exit 0, Node v24.
- Keputusan user: (1) ganti total kode lama; (2) belum login → `/login?redirectTo=...`, sudah login tapi bukan pemilik → `/riwayat`; (3) failed/expired hanya mengubah `payment_status`, status booking tetap `pending`.

---

## Langkah 1 — Dependensi & env

1. `npm install midtrans-client`.
2. Buat `types/midtrans-client.d.ts` (deklarasi minimal `Snap`, `CoreApi`, `createTransaction`, `transaction.status`, `transaction.notification`) agar `next build` tidak error TS7016.
3. `.env.example`: **tidak diubah** (sudah berisi `MIDTRANS_SERVER_KEY`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`, `SUPABASE_SERVICE_ROLE_KEY`). Tidak menyentuh/membaca `.env.local`; tidak menaruh key di kode.

## Langkah 2 — Database: `supabase/migrations/0007_payments.sql` (+ konten identik ditambahkan ke `supabase/setup_all.sql` sebagai "BAGIAN 6/6")

Semua idempotent (`IF NOT EXISTS`, `DROP TRIGGER IF EXISTS`, blok `DO $$` untuk FK/constraint):

1. **Kolom baru `bookings`**: `payment_status text NOT NULL DEFAULT 'unpaid'` + CHECK `(unpaid|paid|failed|expired|refunded)`; `payment_method text`; `order_id text` UNIQUE; `snap_token text`; `paid_at timestamptz`; `payment_expires_at timestamptz`.
2. **Index**: `bookings(order_id)`, `payments(order_id)`.
3. **Tabel `payments`**: `id uuid PK`, `booking_id uuid REFERENCES bookings(id) ON DELETE CASCADE`, `order_id text NOT NULL UNIQUE` (kunci idempotensi), `gross_amount integer`, `payment_type text`, `transaction_status text`, `raw_response jsonb`, `created_at timestamptz default now()`.
4. **RLS `payments`**: ENABLE; SELECT pemilik via booking (`EXISTS ... b.user_id = auth.uid()`); SELECT admin (`is_admin()`); **tanpa** policy INSERT/UPDATE/DELETE → tulis hanya via service role (BYPASSRLS).
5. **GRANT**: `GRANT SELECT ON TABLE public.payments TO authenticated` (project ini tidak auto-expose tabel baru).
6. **Trigger `enforce_booking_payment_guard`** (BEFORE UPDATE ON `bookings`, SECURITY DEFINER, `search_path=public`): bila `auth.uid() IS NOT NULL AND NOT is_admin()` dan ada perubahan pada `payment_status, payment_method, order_id, snap_token, paid_at, payment_expires_at, status` → `RAISE EXCEPTION` (pesan Indonesia), **kecuali** transisi `OLD.status='pending' AND NEW.status='dibatalkan' AND NEW.user_id=auth.uid()` (jalur `cancel_own_booking`). Webhook/status-route (service role, `auth.uid()` NULL) & admin → lolos. Tidak bentrok dengan trigger 0006 (khusus `profiles.role`).

## Langkah 3 — Server lib

### `lib/midtrans.ts` (refactor total pakai `midtrans-client`)
- `midtransConfigured()` (server key ada), tambah `midtransClientKey()` & `midtransReady()` (server+client key ada). Jika tidak siap → UI tampilkan "Pembayaran belum dikonfigurasi", tanpa crash.
- `snapScriptUrl()` dipertahankan (sandbox/production dari `MIDTRANS_IS_PRODUCTION`).
- `createSnapTransaction(input)` → `Snap.createTransaction({transaction_details, item_details, customer_details, expiry:{duration:24, unit:'hours'}})`; return `{token, redirect_url, error}` (catch `MidtransError`, pesan Indonesia).
- Baru `getMidtransStatus(orderId)` → `new CoreApi({...}).transaction.status(orderId)`.
- Pertahankan `verifyMidtransSignature` (SHA512 order_id+status_code+gross_amount+serverKey via `node:crypto`).
- **Baru** `lib/payment/midtrans-mapper.ts`: `mapMidtransToPayment(transaction_status, fraud_status)` → `paid|unpaid|failed|expired|refunded|null`:
  - `settlement` → paid; `capture`+`accept` → paid; `capture`+`challenge` → null (belum final); `pending` → unpaid; `deny|cancel|failure` → failed; `expire` → expired; `refund`/`partial_refund` → refunded.
- **Baru** `lib/payment/sync.ts` (`applyPaymentUpdate(admin, booking, payload)`): cocokkan `Number(gross_amount)` dengan `final_price > 0 ? final_price : total_price` (tolak bila beda); upsert `payments` `ON CONFLICT (order_id) DO UPDATE` (idempotent); update `bookings`: `payment_status`, `payment_method`, dan bila paid → `paid_at = now()` + `status = 'dikonfirmasi'`; set `order_id` bila belum ada. Dipakai webhook & status-route.
- `lib/supabase/admin.ts`: tidak diubah.

## Langkah 4 — API routes (hapus 2 lama, buat 3 baru)

Hapus: `app/api/payment/route.ts`, `app/api/midtrans/notification/route.ts`.

1. **`app/api/payment/create/route.ts`** (POST, login, zod):
   - 503 "Pembayaran belum dikonfigurasi" bila `!midtransConfigured()`.
   - Booking harus milik user; tolak bila `payment_status='paid'` atau `status != 'pending'` (409).
   - `gross_amount` integer dari DB (`final_price` fallback `total_price`); tolak ≤ 0.
   - **Pakai ulang** `snap_token` bila `payment_expires_at > now()`.
   - `order_id = AW-<epoch-ms>-<6 char acak>`. `item_details`: `[{id:item_id, name:tipeLabel+item_name ≤50 char, price:total_price, quantity:1}]` + bila `discount_amount > 0` tambah `{id:'DISCOUNT', name:'Diskon ...', price:-discount_amount, quantity:1}` → Σ = gross_amount. `customer_details` dari profil + email. Expiry 24 jam.
   - Simpan via `getAdminClient()`: `order_id`, `snap_token`, `payment_expires_at = now()+24h`; service role null → 503.
   - Return `{ token, orderId }`.
2. **`app/api/payment/notification/route.ts`** (POST, tanpa login — sudah dikecualikan matcher `proxy.ts`):
   - Verifikasi signature → 401 bila gagal. Lookup booking by `order_id` via service role; tak ditemukan → 200 `{ok:true}`.
   - Mapping → `null` (challenge) → 200 tanpa perubahan; selanjutnya `applyPaymentUpdate` (cocokkan gross_amount; 400 bila beda).
3. **`app/api/payment/status/route.ts`** (GET `?bookingId=`, login, milik sendiri):
   - `!midtransConfigured()` → 503; booking tanpa `order_id` → 409 "Pembayaran belum dimulai."
   - `getMidtransStatus(order_id)` → `applyPaymentUpdate` (pemetaan sama; webhook tak menjangkau localhost) → `{ paymentStatus, bookingStatus, paidAt }`.

Semua pengecekan dilakukan di server (bukan hanya UI).

## Langkah 5 — UI

### Halaman baru
- **`app/pembayaran/[bookingId]/page.tsx`** (server, `params: Promise<{bookingId}>` gaya `app/tour/[slug]`): belum login → `redirect("/login?redirectTo=/pembayaran/...")`; login tapi bukan pemilik → `redirect("/riwayat")`. Render `<Script src={snapScriptUrl()} data-client-key={...} strategy="lazyOnload">` bila `midtransReady()`. Isi: `PaymentSummary`, `PaymentCountdown`, `PayButton` (atau badge hasil + "Lihat Detail" bila paid / "Kedaluwarsa" bila lewat). Tanpa konfigurasi → kartu "Pembayaran belum dikonfigurasi".
- **`app/pembayaran/[bookingId]/selesai/page.tsx`** (server, cek pemilik sama): sukses (`paid` → tombol "Lihat Riwayat"), menunggu (`unpaid` → "Kembali ke Pembayaran"), gagal (`failed|expired|refunded` → "Coba Bayar Lagi" bila masih bisa). Tampilkan order_id, metode, waktu bayar (format Indonesia).

### Komponen baru `components/payment/`
- `PaymentSummary.tsx`: ringkasan + rincian harga (harga coret bila diskon > 0, diskon, **total bayar dari `final_price`/`total_price` DB**), order_id.
- `PaymentCountdown.tsx` ("use client"): hitung mundur ke `payment_expires_at` (timer, format Indonesia, "Kedaluwarsa" + nonaktifkan aksi bayar saat 0).
- `PaymentStatusBadge.tsx`: unpaid→"Menunggu Bayar" (warning), paid→"Lunas" (success), failed→"Gagal" (danger), expired→"Kedaluwarsa" (outline), refunded→"Dikembalikan" (info).
- `PayButton.tsx` ("use client"): POST `/api/payment/create` → `window.snap.pay(token, {onSuccess, onPending, onError, onClose})`; tiap callback: toast, GET `/api/payment/status?bookingId=` (sinkron DB), `router.replace(/pembayaran/[id]/selesai)` + `refresh()`. Global `window.snap` declaration. Pesan error bahasa Indonesia; gaya `Button loading` mengikuti kode ada.

### Perubahan lama
- `lib/actions/booking.ts` (`createBooking`): tangkap uuid hasil RPC `create_booking_secure` → `redirect(\`/pembayaran/${bookingId}\`)` (alur tetap lewat RPC, harga dihitung server).
- `app/riwayat/page.tsx`: hapus `<Script>` snap & `SuccessToast`; teruskan `reviewed`.
- `components/booking/BookingCard.tsx`: `PaymentStatusBadge`; aksi: unpaid & belum lewat `payment_expires_at` → **"Bayar Sekarang"** (`Link` ke `/pembayaran/[id]`); lewat → "Kedaluwarsa"; paid → **"Lihat Detail"** ke `/pembayaran/[id]/selesai`; **"Beri Ulasan"** tetap untuk `status === 'selesai' && payment_status === 'paid' && !reviewed`; "Batalkan" tetap untuk pending.
- **Hapus** `components/booking/PayNowButton.tsx`.
- `components/admin/OrderManager.tsx`: kolom "Pembayaran" (badge + metode), filter `payment_status` & filter metode; `getSearchText` diperluas.
- `types/database.ts`: `PaymentStatus`, kolom baru `bookings`, tabel `payments`. `types/index.ts`: ekspor `PaymentStatus` & `Payment`. `lib/utils.ts`: `paymentStatusLabel()` (Indonesia).

Tema hijau tua dan struktur komponen yang ada tidak diubah (gaya mengikuti pola `rounded-2xl border-slate-100 bg-white`, `Badge`, `Button` yang ada).

## Langkah 6 — Verifikasi & laporan

1. `npm run lint` dan `npm run build` sampai **0 error** (baseline sudah bersih).
2. Pastikan `0007_payments.sql` = bagian yang ditambahkan ke `setup_all.sql`.
3. Laporan akhir: file berubah/baru/hapus, cara menjalankan `0007` di SQL Editor Supabase, env yang harus user isi, dan langkah uji sandbox (card test 4811111111111114 sukses / 4911111111111113 pending / 4911111111111122 gagal; simulasi webhook `curl` dengan signature SHA512 yang dihitung sendiri; uji tombol "Cek Status" karena localhost tak menerima notifikasi).
