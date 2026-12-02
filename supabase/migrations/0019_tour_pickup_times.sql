-- ============================================================
-- 0019_tour_pickup_times.sql (Akbar Wisata)
-- Jalankan SETELAH 0018_roles_admin_only.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. CHECK constraint bookings.pickup_time untuk tour. Aman terhadap data
--      lama: NOT VALID + pengecualian baris yang dibuat sebelum migrasi ini.
--   2. create_booking_secure (signature TIDAK berubah): untuk type = 'tour'
--      MENOLAK pickup_time kosong / bukan 04:00, 09:00, 23:00.
--      Bus, hotel, stok, diskon, terminal, alamat, dan S&K tidak diubah.
--   3. update_booking_pickup: jam saat Ubah di halaman pembayaran juga
--      hanya boleh tiga nilai itu (tetap hanya saat unpaid).
--   4. enforce_booking_pickup_guard: jam boleh diubah selama unpaid, dan
--      nilainya tetap dibatasi tiga pilihan yang sama.
--
-- Migrasi lama (0001-0018) TIDAK diubah.
-- ============================================================

-- ------------------------------------------------------------
-- 1. CHECK constraint yang aman untuk data lama
--    Baris tour lama (created_at sebelum migrasi ini) tetap diperbolehkan
--    walaupun jamnya di luar tiga pilihan. Baris baru selalu dibatasi.
--    NOT VALID mencegah kegagalan validasi massal pada data yang sudah ada.
-- ------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'bookings_tour_pickup_time_check'
      AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_tour_pickup_time_check
      CHECK (
        type <> 'tour'
        OR pickup_time IS NULL
        OR pickup_time IN (time '04:00', time '09:00', time '23:00')
        OR created_at < timestamptz '2026-11-25 00:00:00+00'
      )
      NOT VALID;
  END IF;
END $$;

-- Validasi hanya bila semua baris lama lolos; bila ada data lama yang
-- tidak sesuai, constraint tetap NOT VALID dan tetap mengawasi baris baru.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'bookings_tour_pickup_time_check'
      AND conrelid = 'public.bookings'::regclass
  ) THEN
    BEGIN
      ALTER TABLE public.bookings VALIDATE CONSTRAINT bookings_tour_pickup_time_check;
    EXCEPTION WHEN check_violation THEN
      NULL; -- data lama sengaja dikecualikan
    END;
  END IF;
END $$;

COMMENT ON COLUMN public.bookings.pickup_time IS
  'Jam penjemputan tour. Pilihan yang diizinkan: 04:00, 09:00, 23:00 WIB (tersimpan sebagai 04:00:00, dst).';

-- ------------------------------------------------------------
-- 2. create_booking_secure (signature TIDAK berubah)
--    Isi mengikuti 0017 + validasi jam jemput tour.
--    Logika stok, diskon, pickup address, terminal, dan S&K dipertahankan.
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

    -- JAM JEMPUT TOUR: wajib dan HANYA tiga pilihan yang diizinkan.
    -- COALESCE menangani kunci.absen maupun nilai JSON null.
    IF COALESCE(p_details->>'pickup_time', '') NOT IN ('04:00', '09:00', '23:00') THEN
      RAISE EXCEPTION 'Pilih jam penjemputan.';
    END IF;
    -- Cast '04:00' -> time menghasilkan 04:00:00 di kolom bookings.pickup_time.
    v_pickup_time := (p_details->>'pickup_time')::time;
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

-- ------------------------------------------------------------
-- 3. update_booking_pickup (signature TIDAK berubah)
--    Jam ubahan dari halaman pembayaran juga dibatasi tiga pilihan.
--    Seluruh validasi kepemilikan, tipe tour, dan status unpaid dijaga.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_booking_pickup(
  p_booking_id uuid,
  p_address text,
  p_city text,
  p_notes text DEFAULT NULL,
  p_lat numeric DEFAULT NULL,
  p_lng numeric DEFAULT NULL,
  p_time time DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings%ROWTYPE;
  v_address text;
  v_city text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Anda harus masuk terlebih dahulu.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;
  IF v_booking.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Anda tidak berhak mengubah pesanan ini.';
  END IF;
  IF v_booking.type <> 'tour' THEN
    RAISE EXCEPTION 'Titik penjemputan hanya berlaku untuk pesanan tour.';
  END IF;
  IF v_booking.payment_status = 'paid' OR v_booking.paid_at IS NOT NULL THEN
    RAISE EXCEPTION 'Titik penjemputan tidak dapat diubah setelah pembayaran.';
  END IF;

  v_address := btrim(COALESCE(p_address, ''));
  v_city := btrim(COALESCE(p_city, ''));

  IF length(v_address) < 10 THEN
    RAISE EXCEPTION 'Alamat penjemputan minimal 10 karakter.';
  END IF;
  IF v_city = '' THEN
    RAISE EXCEPTION 'Kota atau kecamatan penjemputan wajib diisi.';
  END IF;
  IF p_time IS NULL OR p_time NOT IN (time '04:00', time '09:00', time '23:00') THEN
    RAISE EXCEPTION 'Pilih jam penjemputan.';
  END IF;

  UPDATE public.bookings
  SET pickup_address = v_address,
      pickup_city = v_city,
      pickup_notes = NULLIF(btrim(COALESCE(p_notes, '')), ''),
      pickup_lat = p_lat,
      pickup_lng = p_lng,
      pickup_time = p_time
  WHERE id = p_booking_id;
END;
$$;
REVOKE ALL ON FUNCTION public.update_booking_pickup(uuid, text, text, text, numeric, numeric, time) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_booking_pickup(uuid, text, text, text, numeric, numeric, time) TO authenticated;

-- ------------------------------------------------------------
-- 4. Trigger pelindung pickup (dipertahankan + batasan jam)
--    Jam masih BOLEH diubah selama unpaid; yang dilarang adalah nilai
--    di luar tiga pilihan dan perubahan setelah pembayaran.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_booking_pickup_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.type = 'tour'
     AND NEW.pickup_time IS NOT NULL
     AND NEW.pickup_time IS DISTINCT FROM OLD.pickup_time
     AND NEW.pickup_time NOT IN (time '04:00', time '09:00', time '23:00') THEN
    RAISE EXCEPTION 'Pilih jam penjemputan.';
  END IF;

  IF (OLD.payment_status = 'paid' OR OLD.paid_at IS NOT NULL)
     AND (
       NEW.pickup_address IS DISTINCT FROM OLD.pickup_address OR
       NEW.pickup_city    IS DISTINCT FROM OLD.pickup_city OR
       NEW.pickup_notes   IS DISTINCT FROM OLD.pickup_notes OR
       NEW.pickup_lat     IS DISTINCT FROM OLD.pickup_lat OR
       NEW.pickup_lng     IS DISTINCT FROM OLD.pickup_lng OR
       NEW.pickup_time    IS DISTINCT FROM OLD.pickup_time
     ) THEN
    RAISE EXCEPTION 'Titik penjemputan tidak dapat diubah setelah pembayaran.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_booking_pickup_guard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_booking_pickup_guard() TO postgres, service_role;

DROP TRIGGER IF EXISTS trg_bookings_pickup_guard ON public.bookings;
CREATE TRIGGER trg_bookings_pickup_guard
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_booking_pickup_guard();

-- ============================================================
-- SELESAI 0019
-- ============================================================
