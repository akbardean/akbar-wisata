-- ============================================================
-- Migrasi 0015 — TERMINAL NAIK/TURUN BUS (Akbar Wisata)
-- Jalankan SETELAH 0014_refunds.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. Tabel bus_terminals + RLS/GRANT (baca publik, tulis admin)
--   2. Kolom terminal pada buses + notes naik/turun
--   3. Kolom photos pada bus_companies (upload foto PO)
--   4. Kolom terminal pada bookings (disalin create_booking_secure)
--   5. Seed satu terminal utama per kota data bus
--   6. create_booking_secure: salin terminal naik/turun + snapshot
--      ke details (dipakai voucher & email), tanpa mengubah validasi
--      kursi, stok, maupun diskon.
--
-- CATATAN VERIFIKASI:
--   - lat/lng sengaja NULL karena belum diverifikasi lapangan.
--   - maps_url hanya pencarian Google Maps dari nama + kota.
--   - notes menandai agar admin memverifikasi nama/alamat dan
--     memastikan PO benar melayani terminal tersebut (banyak PO
--     punya agen/loket sendiri di titik berbeda).
-- ============================================================

-- ========== 1. TABEL bus_terminals ==========

CREATE TABLE IF NOT EXISTS public.bus_terminals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city text NOT NULL,
  name text NOT NULL,
  address text,
  lat numeric,
  lng numeric,
  maps_url text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city, name)
);

-- Satu terminal utama per kota.
CREATE UNIQUE INDEX IF NOT EXISTS bus_terminals_city_primary_key
  ON public.bus_terminals (city)
  WHERE is_primary;

CREATE INDEX IF NOT EXISTS idx_bus_terminals_city
  ON public.bus_terminals (city, name);

DROP TRIGGER IF EXISTS trg_bus_terminals_updated_at ON public.bus_terminals;
CREATE TRIGGER trg_bus_terminals_updated_at
  BEFORE UPDATE ON public.bus_terminals
  FOR EACH ROW EXECUTE FUNCTION public.set_inventory_updated_at();

-- ========== 2. KOLOM TERMINAL PADA BUSES ==========

ALTER TABLE public.buses
  ADD COLUMN IF NOT EXISTS boarding_terminal_id uuid,
  ADD COLUMN IF NOT EXISTS dropoff_terminal_id uuid,
  ADD COLUMN IF NOT EXISTS boarding_note text,
  ADD COLUMN IF NOT EXISTS dropoff_note text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'buses_boarding_terminal_id_fkey'
  ) THEN
    ALTER TABLE public.buses
      ADD CONSTRAINT buses_boarding_terminal_id_fkey
      FOREIGN KEY (boarding_terminal_id) REFERENCES public.bus_terminals(id)
      ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'buses_dropoff_terminal_id_fkey'
  ) THEN
    ALTER TABLE public.buses
      ADD CONSTRAINT buses_dropoff_terminal_id_fkey
      FOREIGN KEY (dropoff_terminal_id) REFERENCES public.bus_terminals(id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- ========== 3. FOTO PO DARI ADMIN ==========

ALTER TABLE public.bus_companies
  ADD COLUMN IF NOT EXISTS photos text[] NOT NULL DEFAULT '{}';

-- ========== 4. KOLOM TERMINAL PADA BOOKINGS ==========

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS boarding_terminal_id uuid,
  ADD COLUMN IF NOT EXISTS dropoff_terminal_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_boarding_terminal_id_fkey'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_boarding_terminal_id_fkey
      FOREIGN KEY (boarding_terminal_id) REFERENCES public.bus_terminals(id)
      ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_dropoff_terminal_id_fkey'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_dropoff_terminal_id_fkey
      FOREIGN KEY (dropoff_terminal_id) REFERENCES public.bus_terminals(id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- ========== 5. RLS & GRANT ==========

ALTER TABLE public.bus_terminals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bus_terminals_public_read" ON public.bus_terminals;
CREATE POLICY "bus_terminals_public_read" ON public.bus_terminals
  FOR SELECT USING (is_active OR public.is_admin());

DROP POLICY IF EXISTS "bus_terminals_admin_write" ON public.bus_terminals;
CREATE POLICY "bus_terminals_admin_write" ON public.bus_terminals
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON TABLE public.bus_terminals TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.bus_terminals TO authenticated;
GRANT ALL ON TABLE public.bus_terminals TO service_role;

-- ========== 6. SEED TERMINAL UTAMA ==========

INSERT INTO public.bus_terminals (city, name, address, maps_url, notes, is_primary)
VALUES
  (
    'Jakarta',
    'Terminal Pulo Gebang',
    'Jl. Raya Bekasi Timur, Cakung, Jakarta Timur',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Pulo%20Gebang%20Jakarta',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Bandung',
    'Terminal Leuwipanjang',
    'Jl. Soekarno-Hatta No. 205, Bandung',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Leuwipanjang%20Bandung',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Yogyakarta',
    'Terminal Giwangan',
    'Jl. Imogiri Timur, Giwangan, Yogyakarta',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Giwangan%20Yogyakarta',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Solo',
    'Terminal Tirtonadi',
    'Jl. A. Yani No. 296, Surakarta',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Tirtonadi%20Solo',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Semarang',
    'Terminal Terboyo',
    'Jl. Terboyo Industri Raya, Semarang',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Terboyo%20Semarang',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Surabaya',
    'Terminal Purabaya (Bungurasih)',
    'Jl. Letjen Sutoyo, Bungurasih, Sidoarjo',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Purabaya%20Bungurasih%20Surabaya',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Malang',
    'Terminal Arjosari',
    'Jl. Raden Panji Suroso, Arjosari, Malang',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Arjosari%20Malang',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Denpasar',
    'Terminal Mengwi',
    'Jl. Raya Denpasar-Singaraja, Mengwi, Badung',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Mengwi%20Badung',
    'Verifikasi nama dan alamat sebelum rilis',
    false
  ),
  (
    'Bali',
    'Terminal Ubung (Denpasar)',
    'Jl. Cokroaminoto, Ubung, Denpasar',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Ubung%20Denpasar',
    'Verifikasi nama dan alamat sebelum rilis. Kota "Bali" tumpang tindih dengan Denpasar.',
    false
  ),
  (
    'Medan',
    'Terminal Amplas',
    'Jl. Sisingamangaraja, Amplas, Medan',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Amplas%20Medan',
    'Verifikasi nama dan alamat sebelum rilis. Belum ada jadwal bus di data seed.',
    false
  ),
  (
    'Makassar',
    'Terminal Daya',
    'Jl. Kapasa Raya, Daya, Makassar',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Daya%20Makassar',
    'Verifikasi nama dan alamat sebelum rilis. Belum ada jadwal bus di data seed.',
    false
  ),
  (
    'Lombok',
    'Terminal Mandalika (Mataram)',
    'Jl. Bung Karno, Mataram, Lombok',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Mandalika%20Mataram',
    'Verifikasi nama dan alamat sebelum rilis. Belum ada jadwal bus di data seed.',
    false
  ),
  (
    'Balikpapan',
    'Terminal Batu Ampar',
    'Jl. Soekarno-Hatta, Batu Ampar, Balikpapan',
    'https://www.google.com/maps/search/?api=1&query=Terminal%20Batu%20Ampar%20Balikpapan',
    'Verifikasi nama dan alamat sebelum rilis. Belum ada jadwal bus di data seed.',
    false
  )
ON CONFLICT (city, name) DO NOTHING;

-- Jadikan terminal seed sebagai terminal utama hanya jika kota itu
-- belum punya terminal utama (tidak menimpa pilihan admin).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('Jakarta', 'Terminal Pulo Gebang'),
      ('Bandung', 'Terminal Leuwipanjang'),
      ('Yogyakarta', 'Terminal Giwangan'),
      ('Solo', 'Terminal Tirtonadi'),
      ('Semarang', 'Terminal Terboyo'),
      ('Surabaya', 'Terminal Purabaya (Bungurasih)'),
      ('Malang', 'Terminal Arjosari'),
      ('Denpasar', 'Terminal Mengwi'),
      ('Bali', 'Terminal Ubung (Denpasar)'),
      ('Medan', 'Terminal Amplas'),
      ('Makassar', 'Terminal Daya'),
      ('Lombok', 'Terminal Mandalika (Mataram)'),
      ('Balikpapan', 'Terminal Batu Ampar')
    ) AS v(city, name)
  LOOP
    UPDATE public.bus_terminals t
    SET is_primary = true
    WHERE t.city = r.city
      AND t.name = r.name
      AND NOT EXISTS (
        SELECT 1 FROM public.bus_terminals x
        WHERE x.city = t.city AND x.is_primary
      );
  END LOOP;
END $$;

-- ========== 7. create_booking_secure (signature TIDAK berubah) ==========
--    Bus: salin terminal naik/turun dari jadwal; bilaNULL pakai terminal
--    utama kota asal/tujuan. Snapshot terminal + catatan disimpan di
--    details agar voucher/email tidak perlu query tambahan.
--    Validasi kursi, stok, promo, dan diskon tetap sama seperti 0013.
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
  v_seats text[];
  v_seat text;
  v_room_id uuid;
  v_inv public.bus_inventory%ROWTYPE;
  v_room_inv public.room_inventory%ROWTYPE;
  v_stay_date date;
  v_night_price integer;
  -- 0015: terminal naik/turun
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

  IF p_type = 'bus' THEN
    SELECT * INTO v_bus
    FROM public.buses
    WHERE id::text = p_item_id AND is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Bus tidak ditemukan atau sudah tidak aktif.';
    END IF;
    v_item_name := v_bus.name;
    v_unit_price := v_bus.price;

    -- Nomor kursi wajib dan jumlahnya = quantity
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

    -- Kunci baris inventori (serialisasi pemesanan pada tanggal yang sama)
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

    -- Bentrok nomor kursi dengan booking valid lain (di bawah lock yang sama)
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

    -- Terminal naik/turun: pilihan jadwal, fallback terminal utama kota.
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
    -- p_details: { room_id, rooms, nights }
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

    -- Kunci + validasi SETIAP malam [check-in, check-out)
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

    -- Titik penjemputan WAJIB untuk tour (dibaca dari p_details)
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

  -- Validasi promo + kunci baris (aman dari race kuota)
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
    terms_accepted, terms_accepted_at,
    boarding_terminal_id, dropoff_terminal_id
  ) VALUES (
    v_user_id, p_type::booking_type, p_item_id, v_item_name,
    p_start_date, p_end_date, v_qty, v_subtotal, 'pending', v_details,
    v_discount_id, v_discount_amount, v_subtotal - v_discount_amount,
    v_pickup_address, v_pickup_city, v_pickup_notes, v_pickup_lat, v_pickup_lng, v_pickup_time,
    v_terms, CASE WHEN v_terms THEN now() ELSE NULL END,
    v_boarding_terminal_id, v_dropoff_terminal_id
  )
  RETURNING id INTO v_booking_id;

  -- Perbarui stok terkunci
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
