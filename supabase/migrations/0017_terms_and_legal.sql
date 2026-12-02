-- ============================================================
-- 0017_terms_and_legal.sql (Akbar Wisata)
-- Jalankan SETELAH 0016_perf_indexes_and_rls.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. Bukti persetujuan S&K: kolom bookings.terms_version
--      (terms_accepted / terms_accepted_at sudah ada sejak 0011).
--   2. Tabel legal_pages sebagai sumber konten halaman legal (bukan hardcode).
--   3. Guard trigger: terms_version ikut dilindungi dari update oleh non-admin.
--   4. create_booking_secure: signature TIDAK berubah (7 argumen), tetapi
--      kini menolak pesanan tanpa persetujuan dan menyimpan versi S&K yang
--      dibaca dari tabel legal_pages. Logika stok, diskon, titik jemput, dan
--      terminal tidak diubah.
--
-- Migrasi lama (0001-0016) TIDAK diubah.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Kolom bukti persetujuan pada bookings
-- ------------------------------------------------------------
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS terms_accepted boolean
  NOT NULL DEFAULT false;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS terms_version text;

COMMENT ON COLUMN public.bookings.terms_accepted_at IS
  'Waktu pengguna menyetujui S&K & Kebijakan Pembatalan saat checkout (diisi server).';
COMMENT ON COLUMN public.bookings.terms_version IS
  'Versi dokumen legal_pages yang disetujui saat checkout (diisi server).';

-- ------------------------------------------------------------
-- 2. Konten halaman legal (sumber: database)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.legal_pages (
  slug text PRIMARY KEY,
  title text NOT NULL,
  content text NOT NULL,
  version text NOT NULL DEFAULT '1.0',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.legal_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Legal pages publicly readable" ON public.legal_pages;
CREATE POLICY "Legal pages publicly readable" ON public.legal_pages
  FOR SELECT TO anon, authenticated
  USING (is_active);

DROP POLICY IF EXISTS "Legal pages admin all" ON public.legal_pages;
CREATE POLICY "Legal pages admin all" ON public.legal_pages
  FOR ALL TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

GRANT SELECT ON public.legal_pages TO anon, authenticated;

DROP TRIGGER IF EXISTS set_legal_pages_updated_at ON public.legal_pages;
CREATE TRIGGER set_legal_pages_updated_at
  BEFORE UPDATE ON public.legal_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

-- Konten awal. Ubah lewat SQL/Supabase Dashboard bila kebijakan berubah.
INSERT INTO public.legal_pages (slug, title, content, version, is_active)
VALUES
  (
    'syarat-ketentuan',
    'Syarat & Ketentuan',
    $legal$Selamat datang di Akbar Wisata. Dengan menggunakan layanan pemesanan tiket bus, kamar hotel, dan paket tour kami, Anda menyetujui ketentuan berikut.

1. Pemesanan
Pemesanan hanya dapat dilakukan oleh pengguna yang telah masuk ke akun dan memiliki data kontak yang valid. Pesanan dianggap sah setelah sistem menerbitkan nomor pesanan dan batas waktu pembayaran.

2. Harga dan Pembayaran
Seluruh harga ditampilkan dalam Rupiah dan dapat berubah sebelum pesanan dibuat. Pembayaran harus diselesaikan sebelum batas waktu yang tertera pada halaman pembayaran. Pesanan yang belum dibayar dalam batas tersebut akan kedaluwarsa dan stok dikembalikan otomatis.

3. Konfirmasi Mitra
Jadwal, harga akhir, dan ketersediaan dapat dikonfirmasi ulang oleh mitra sebelum pesanan dinyatakan terkonfirmasi. Kami akan menghubungi Anda apabila diperlukan penyesuaian.

4. Data Pemesan
Anda wajib memberikan data penumpang atau tamu yang benar dan dapat dihubungi. Akibat dari data yang tidak akurat menjadi tanggung jawab pemesan.

5. Penggunaan Layanan
Tiket dan kamar hanya dapat digunakan oleh pihak yang namanya tercantum dalam pesanan. Dilarang menjual kembali atau memindahkan tiket tanpa persetujuan tertulis dari pihak mitra.

6. Perubahan Ketentuan
Kami berhak memperbarui ketentuan ini. Versi yang berlaku adalah versi yang tercantum pada halaman ini dan menjadi acuan versi persetujuan yang disimpan pada setiap pesanan.

7. Hukum yang Berlaku
Ketentuan ini tunduk pada hukum yang berlaku di Indonesia.$legal$,
    '2026-11-24',
    true
  ),
  (
    'kebijakan-pembatalan',
    'Kebijakan Pembatalan',
    $legal$Kebijakan ini mengatur pembatalan pesanan tiket bus, kamar hotel, dan paket tour yang dibuat melalui Akbar Wisata.

1. Pembatalan Sebelum Konfirmasi Mitra
Pembatalan mandiri dapat diajukan selama pesanan belum dikonfirmasi mitra. Pengajuan dibuat melalui halaman Riwayat Pesanan dengan menyertakan alasan pembatalan.

2. Pesanan yang Sudah Dibayar
Apabila pembayaran sudah diterima namun pesanan belum dikonfirmasi mitra, pengajuan pembatalan akan diproses sebagai permintaan refund. Refund akan ditinjau dan diproses oleh admin sesuai estimasi waktu yang diinformasikan.

3. Pesanan yang Sudah Dikonfirmasi
Untuk pesanan yang sudah dikonfirmasi mitra, pembatalan tunduk pada kebijakan mitra masing-masing. Biaya yang tidak dapat dikembalikan dapat dipotong dari jumlah refund.

4. Kedaluwarsa Pembayaran
Pesanan dengan status menunggu pembayaran yang melewati batas waktu akan dibatalkan otomatis oleh sistem. Stok yang terkait akan dikembalikan otomatis.

5. Perubahan Jadwal
Apabila mitra mengubah jadwal atau ketersediaan secara signifikan, kami akan menghubungi Anda untuk memilih jadwal pengganti atau mengajukan pembatalan tanpa biaya tambahan.

6. Cara Mengajukan
Buka Riwayat Pesanan, pilih pesanan yang ingin dibatalkan, lalu kirim alasan pembatalan. Anda juga dapat menghubungi Pusat Bantuan untuk bantuan lebih lanjut.

7. Versi Kebijakan
Versi kebijakan yang Anda setujui saat checkout disimpan pada data pesanan sebagai bukti persetujuan.$legal$,
    '2026-11-24',
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------
-- 3. Guard trigger: lindungi juga terms_version
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_booking_fulfillment_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.fulfillment_status IS DISTINCT FROM OLD.fulfillment_status
      OR NEW.partner_name IS DISTINCT FROM OLD.partner_name
      OR NEW.partner_booking_code IS DISTINCT FROM OLD.partner_booking_code
      OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
      OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at
      OR NEW.confirmed_by IS DISTINCT FROM OLD.confirmed_by
      OR NEW.terms_accepted IS DISTINCT FROM OLD.terms_accepted
      OR NEW.terms_accepted_at IS DISTINCT FROM OLD.terms_accepted_at
      OR NEW.terms_version IS DISTINCT FROM OLD.terms_version
    THEN
      IF NOT (
        OLD.status = 'pending'
        AND NEW.status = 'dibatalkan'
        AND NEW.user_id = auth.uid()
        AND OLD.fulfillment_status = 'menunggu_konfirmasi'
        AND NEW.fulfillment_status = 'dibatalkan'
        AND NEW.partner_name IS NOT DISTINCT FROM OLD.partner_name
        AND NEW.partner_booking_code IS NOT DISTINCT FROM OLD.partner_booking_code
        AND NEW.admin_notes IS NOT DISTINCT FROM OLD.admin_notes
        AND NEW.confirmed_at IS NOT DISTINCT FROM OLD.confirmed_at
        AND NEW.confirmed_by IS NOT DISTINCT FROM OLD.confirmed_by
        AND NEW.terms_accepted IS NOT DISTINCT FROM OLD.terms_accepted
        AND NEW.terms_accepted_at IS NOT DISTINCT FROM OLD.terms_accepted_at
        AND NEW.terms_version IS NOT DISTINCT FROM OLD.terms_version
      ) THEN
        RAISE EXCEPTION 'Anda tidak memiliki izin mengubah data pemenuhan pesanan ini.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_booking_fulfillment_guard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_booking_fulfillment_guard() TO postgres, service_role;

DROP TRIGGER IF EXISTS trg_bookings_fulfillment_guard ON public.bookings;
CREATE TRIGGER trg_bookings_fulfillment_guard
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_booking_fulfillment_guard();

-- ------------------------------------------------------------
-- 4. create_booking_secure (signature TIDAK berubah)
--    Isi mengikuti 0015 + validasi persetujuan + terms_version.
--    Semua logika stok, diskon, pickup, dan terminal dipertahankan.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_booking_secure(
  p_type text,
  p_item_id text,
  p_start_date date,
  p_end_date date,
  p_quantity integer,
  p_details jsonb DEFAULT '{}'::jsonb,
  p_promo_code text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_item_name text;
  v_unit_price integer;
  v_nights integer := 1;
  v_qty integer := GREATEST(COALESCE(p_quantity, 1), 1);
  v_subtotal integer := 0;
  v_discount_id uuid := NULL;
  v_discount_amount integer := 0;
  v_discount public.discounts%ROWTYPE;
  v_booking_id uuid;
  v_pickup_address text := NULL;
  v_pickup_city text := NULL;
  v_pickup_notes text := NULL;
  v_pickup_lat numeric := NULL;
  v_pickup_lng numeric := NULL;
  v_pickup_time time := NULL;
  v_terms boolean := COALESCE(p_details->>'accept_terms', '') = 'true';
  v_terms_version text := NULL;
  v_seats text[];
  v_seat text;
  v_room_id uuid;
  v_inv public.bus_inventory%ROWTYPE;
  v_room_inv public.room_inventory%ROWTYPE;
  v_stay_date date;
  v_night_price integer;
  v_bus public.buses%ROWTYPE;
  v_boarding_terminal_id uuid := NULL;
  v_dropoff_terminal_id uuid := NULL;
  v_boarding_terminal jsonb := NULL;
  v_dropoff_terminal jsonb := NULL;
  v_details jsonb := COALESCE(p_details, '{}'::jsonb);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Anda harus masuk untuk melakukan pemesanan.';
  END IF;
  IF p_type NOT IN ('bus', 'hotel', 'tour') THEN
    RAISE EXCEPTION 'Jenis pemesanan tidak dikenal.';
  END IF;
  IF NOT v_terms THEN
    RAISE EXCEPTION 'Anda harus menyetujui Syarat & Ketentuan dan Kebijakan Pembatalan.';
  END IF;

  -- Versi dokumen diambil dari database, bukan dari payload klien.
  SELECT version INTO v_terms_version
  FROM public.legal_pages
  WHERE slug = 'syarat-ketentuan' AND is_active
  LIMIT 1;
  v_terms_version := COALESCE(NULLIF(btrim(v_terms_version), ''), '2026-11-24');

  IF p_type = 'bus' THEN
    SELECT * INTO v_bus
    FROM public.buses
    WHERE id::text = p_item_id AND is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Bus tidak ditemukan atau sudah tidak aktif.';
    END IF;
    v_item_name := v_bus.name;
    v_unit_price := v_bus.price;

    SELECT array_agg(value)
    INTO v_seats
    FROM jsonb_array_elements_text(COALESCE(p_details->'seats', '[]'::jsonb)) AS value;
    v_seats := COALESCE(v_seats, ARRAY[]::text[]);
    IF array_length(v_seats, 1) IS NULL THEN
      RAISE EXCEPTION 'Pilih minimal satu kursi.';
    END IF;
    IF array_length(v_seats, 1) <> v_qty THEN
      RAISE EXCEPTION 'Jumlah kursi tidak sesuai dengan jumlah pemesanan.';
    END IF;

    SELECT * INTO v_inv
    FROM public.bus_inventory
    WHERE bus_id = p_item_id::uuid AND travel_date = p_start_date
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Tanggal keberangkatan bus ini belum dibuka.';
    END IF;
    IF NOT v_inv.is_open THEN
      RAISE EXCEPTION 'Pemesanan untuk tanggal ini sedang ditutup.';
    END IF;
    IF v_inv.seats_booked + v_qty > v_inv.seats_total THEN
      RAISE EXCEPTION 'Kursi tidak mencukupi untuk tanggal tersebut. Sisa kursi: %.',
        GREATEST(v_inv.seats_total - v_inv.seats_booked, 0);
    END IF;

    FOREACH v_seat IN ARRAY v_seats LOOP
      IF EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.type = 'bus'
          AND b.item_id = p_item_id
          AND b.start_date = p_start_date
          AND b.status = 'pending'
          AND b.payment_status IN ('unpaid', 'paid')
          AND b.details->'seats' ? v_seat
      ) THEN
        RAISE EXCEPTION 'Kursi nomor % sudah dipesan untuk tanggal tersebut.', v_seat;
      END IF;
    END LOOP;

    v_boarding_terminal_id := v_bus.boarding_terminal_id;
    IF v_boarding_terminal_id IS NULL THEN
      SELECT t.id INTO v_boarding_terminal_id
      FROM public.bus_terminals t
      WHERE lower(btrim(t.city)) = lower(btrim(v_bus.origin))
        AND t.is_active AND t.is_primary
      ORDER BY t.name
      LIMIT 1;
    END IF;

    v_dropoff_terminal_id := v_bus.dropoff_terminal_id;
    IF v_dropoff_terminal_id IS NULL THEN
      SELECT t.id INTO v_dropoff_terminal_id
      FROM public.bus_terminals t
      WHERE lower(btrim(t.city)) = lower(btrim(v_bus.destination))
        AND t.is_active AND t.is_primary
      ORDER BY t.name
      LIMIT 1;
    END IF;

    IF v_boarding_terminal_id IS NOT NULL THEN
      SELECT to_jsonb(t) INTO v_boarding_terminal
      FROM public.bus_terminals t
      WHERE t.id = v_boarding_terminal_id;
    END IF;
    IF v_dropoff_terminal_id IS NOT NULL THEN
      SELECT to_jsonb(t) INTO v_dropoff_terminal
      FROM public.bus_terminals t
      WHERE t.id = v_dropoff_terminal_id;
    END IF;

    v_details := v_details || jsonb_build_object(
      'boarding_terminal', v_boarding_terminal,
      'dropoff_terminal', v_dropoff_terminal,
      'boarding_note', v_bus.boarding_note,
      'dropoff_note', v_bus.dropoff_note
    );

    v_subtotal := v_unit_price * v_qty;
  ELSIF p_type = 'hotel' THEN
    SELECT r.id, r.name, r.price_per_night INTO v_room_id, v_item_name, v_unit_price
    FROM public.rooms r
    JOIN public.hotels h ON h.id = r.hotel_id
    WHERE r.id::text = (p_details->>'room_id')
      AND r.is_active AND h.is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Kamar tidak ditemukan atau sudah tidak aktif.';
    END IF;
    IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date <= p_start_date THEN
      RAISE EXCEPTION 'Tanggal check-in dan check-out tidak valid.';
    END IF;
    v_nights := GREATEST(COALESCE(p_end_date - p_start_date, 1), 1);
    v_qty := GREATEST(COALESCE((p_details->>'rooms')::integer, 1), 1);

    FOR v_stay_date IN
      SELECT d::date FROM generate_series(p_start_date, p_end_date - 1, '1 day'::interval) d
    LOOP
      SELECT * INTO v_room_inv
      FROM public.room_inventory
      WHERE room_id = v_room_id AND stay_date = v_stay_date
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Tanggal menginap % belum dibuka.', v_stay_date;
      END IF;
      IF NOT v_room_inv.is_open THEN
        RAISE EXCEPTION 'Pemesanan kamar untuk tanggal % sedang ditutup.', v_stay_date;
      END IF;
      IF v_room_inv.rooms_booked + v_qty > v_room_inv.rooms_total THEN
        RAISE EXCEPTION 'Kamar tidak mencukupi untuk tanggal %. Sisa kamar: %.',
          v_stay_date, GREATEST(v_room_inv.rooms_total - v_room_inv.rooms_booked, 0);
      END IF;

      v_night_price := COALESCE(v_room_inv.price_override, v_unit_price);
      v_subtotal := v_subtotal + (v_night_price * v_qty);
    END LOOP;
  ELSE
    SELECT title, price INTO v_item_name, v_unit_price
    FROM public.tour_packages
    WHERE id::text = p_item_id AND is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Paket tour tidak ditemukan atau sudah tidak aktif.';
    END IF;
    v_subtotal := v_unit_price * v_qty;

    v_pickup_address := btrim(COALESCE(p_details->>'pickup_address', ''));
    v_pickup_city := btrim(COALESCE(p_details->>'pickup_city', ''));
    v_pickup_notes := NULLIF(btrim(COALESCE(p_details->>'pickup_notes', '')), '');

    IF length(v_pickup_address) < 10 THEN
      RAISE EXCEPTION 'Titik penjemputan wajib diisi (alamat lengkap, minimal 10 karakter).';
    END IF;
    IF v_pickup_city IS NULL OR v_pickup_city = '' THEN
      RAISE EXCEPTION 'Kota atau kecamatan penjemputan wajib diisi.';
    END IF;
    IF COALESCE(p_details->>'pickup_lat', '') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN
      v_pickup_lat := (p_details->>'pickup_lat')::numeric;
    END IF;
    IF COALESCE(p_details->>'pickup_lng', '') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN
      v_pickup_lng := (p_details->>'pickup_lng')::numeric;
    END IF;
    IF COALESCE(p_details->>'pickup_time', '') ~ '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?$' THEN
      v_pickup_time := (p_details->>'pickup_time')::time;
    END IF;
  END IF;

  IF p_promo_code IS NOT NULL AND btrim(p_promo_code) <> '' THEN
    SELECT * INTO v_discount
    FROM public.discounts
    WHERE upper(code) = upper(btrim(p_promo_code))
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Kode promo tidak ditemukan.';
    END IF;
    IF NOT v_discount.is_active THEN
      RAISE EXCEPTION 'Kode promo tidak aktif.';
    END IF;
    IF v_discount.start_date IS NOT NULL AND v_discount.start_date > now() THEN
      RAISE EXCEPTION 'Kode promo belum berlaku.';
    END IF;
    IF v_discount.end_date IS NOT NULL AND v_discount.end_date < now() THEN
      RAISE EXCEPTION 'Kode promo sudah berakhir.';
    END IF;
    IF v_discount.quota IS NOT NULL AND v_discount.used_count >= v_discount.quota THEN
      RAISE EXCEPTION 'Kode promo sudah habis.';
    END IF;
    IF v_discount.min_purchase > v_subtotal THEN
      RAISE EXCEPTION 'Minimal pembelian untuk promo ini adalah Rp%s.',
        to_char(v_discount.min_purchase, 'FM999G999G999G999');
    END IF;
    IF v_discount.applies_to <> 'all' AND v_discount.applies_to <> p_type THEN
      RAISE EXCEPTION 'Promo tidak berlaku untuk jenis pemesanan ini.';
    END IF;
    IF v_discount.item_id IS NOT NULL AND v_discount.item_id <> p_item_id THEN
      RAISE EXCEPTION 'Promo tidak berlaku untuk item ini.';
    END IF;

    IF v_discount.type = 'percent' THEN
      v_discount_amount := round(v_subtotal * v_discount.value / 100);
    ELSE
      v_discount_amount := round(v_discount.value);
    END IF;
    IF v_discount.max_discount IS NOT NULL THEN
      v_discount_amount := least(v_discount_amount, v_discount.max_discount);
    END IF;
    v_discount_amount := least(v_discount_amount, v_subtotal);
    v_discount_id := v_discount.id;
  END IF;

  INSERT INTO public.bookings (
    user_id, type, item_id, item_name, start_date, end_date,
    quantity, total_price, status, details,
    discount_id, discount_amount, final_price,
    pickup_address, pickup_city, pickup_notes, pickup_lat, pickup_lng, pickup_time,
    terms_accepted, terms_accepted_at, terms_version,
    boarding_terminal_id, dropoff_terminal_id
  ) VALUES (
    v_user_id, p_type::booking_type, p_item_id, v_item_name,
    p_start_date, p_end_date, v_qty, v_subtotal, 'pending', v_details,
    v_discount_id, v_discount_amount, v_subtotal - v_discount_amount,
    v_pickup_address, v_pickup_city, v_pickup_notes, v_pickup_lat, v_pickup_lng, v_pickup_time,
    v_terms, now(), v_terms_version,
    v_boarding_terminal_id, v_dropoff_terminal_id
  )
  RETURNING id INTO v_booking_id;

  IF p_type = 'bus' THEN
    UPDATE public.bus_inventory
    SET seats_booked = seats_booked + v_qty
    WHERE bus_id = p_item_id::uuid AND travel_date = p_start_date;
  ELSIF p_type = 'hotel' THEN
    FOR v_stay_date IN
      SELECT d::date FROM generate_series(p_start_date, p_end_date - 1, '1 day'::interval) d
    LOOP
      UPDATE public.room_inventory
      SET rooms_booked = rooms_booked + v_qty
      WHERE room_id = v_room_id AND stay_date = v_stay_date;
    END LOOP;
  END IF;

  IF v_discount_id IS NOT NULL THEN
    UPDATE public.discounts SET used_count = used_count + 1 WHERE id = v_discount_id;
  END IF;

  RETURN v_booking_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_booking_secure(text, text, date, date, integer, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking_secure(text, text, date, date, integer, jsonb, text) TO authenticated;

-- ============================================================
-- SELESAI 0017
-- ============================================================
