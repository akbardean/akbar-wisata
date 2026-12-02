-- ============================================================
-- 0013_inventory.sql
-- A. Inventori per tanggal: bus_inventory & room_inventory
-- B. create_booking_secure versi baru (cek + kunci stok atomik)
-- C. release_booking_inventory (idempoten) + cancel_own_booking baru
-- D. RPC ketersediaan untuk sisi pelanggan
-- ============================================================

-- ------------------------------------------------------------
-- A1. bus_inventory per tanggal keberangkatan
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bus_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_id uuid NOT NULL REFERENCES public.buses(id) ON DELETE CASCADE,
  travel_date date NOT NULL,
  seats_total integer NOT NULL DEFAULT 0 CHECK (seats_total >= 0),
  seats_booked integer NOT NULL DEFAULT 0 CHECK (seats_booked >= 0),
  is_open boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bus_inventory_unique UNIQUE (bus_id, travel_date),
  CONSTRAINT bus_inventory_booked_le_total CHECK (seats_booked <= seats_total)
);

CREATE INDEX IF NOT EXISTS idx_bus_inventory_lookup
  ON public.bus_inventory (bus_id, travel_date);

-- ------------------------------------------------------------
-- A2. room_inventory per malam
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  stay_date date NOT NULL,
  rooms_total integer NOT NULL DEFAULT 0 CHECK (rooms_total >= 0),
  rooms_booked integer NOT NULL DEFAULT 0 CHECK (rooms_booked >= 0),
  price_override integer CHECK (price_override IS NULL OR price_override >= 0),
  is_open boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_inventory_unique UNIQUE (room_id, stay_date),
  CONSTRAINT room_inventory_booked_le_total CHECK (rooms_booked <= rooms_total)
);

CREATE INDEX IF NOT EXISTS idx_room_inventory_lookup
  ON public.room_inventory (room_id, stay_date);

CREATE OR REPLACE FUNCTION public.set_inventory_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bus_inventory_updated_at ON public.bus_inventory;
CREATE TRIGGER trg_bus_inventory_updated_at
  BEFORE UPDATE ON public.bus_inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_inventory_updated_at();

DROP TRIGGER IF EXISTS trg_room_inventory_updated_at ON public.room_inventory;
CREATE TRIGGER trg_room_inventory_updated_at
  BEFORE UPDATE ON public.room_inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_inventory_updated_at();

-- RLS: baca publik (sisa stok), tulis hanya admin
ALTER TABLE public.bus_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bus inventory readable by everyone" ON public.bus_inventory;
CREATE POLICY "Bus inventory readable by everyone" ON public.bus_inventory
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Bus inventory admin all" ON public.bus_inventory;
CREATE POLICY "Bus inventory admin all" ON public.bus_inventory
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Room inventory readable by everyone" ON public.room_inventory;
CREATE POLICY "Room inventory readable by everyone" ON public.room_inventory
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Room inventory admin all" ON public.room_inventory;
CREATE POLICY "Room inventory admin all" ON public.room_inventory
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT ON TABLE public.bus_inventory TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bus_inventory TO authenticated;
GRANT SELECT ON TABLE public.room_inventory TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.room_inventory TO authenticated;

-- Flag pelepasan stok (anti dobel saat cancel/gagal/cron)
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS inventory_released boolean
  NOT NULL DEFAULT false;

-- ------------------------------------------------------------
-- B. create_booking_secure (signature TIDAK berubah)
--    Bus: kunci baris inventori + cek sisa + cek bentrok nomor kursi.
--    Hotel: hal sama untuk SETIAP malam [check-in, check-out).
--    Baris inventori tidak ada = tanggal belum dibuka -> tolak.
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
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Anda harus masuk untuk melakukan pemesanan.';
  END IF;
  IF p_type NOT IN ('bus', 'hotel', 'tour') THEN
    RAISE EXCEPTION 'Jenis pemesanan tidak dikenal.';
  END IF;

  IF p_type = 'bus' THEN
    SELECT name, price INTO v_item_name, v_unit_price
    FROM public.buses
    WHERE id::text = p_item_id AND is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Bus tidak ditemukan atau sudah tidak aktif.';
    END IF;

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
    terms_accepted, terms_accepted_at
  ) VALUES (
    v_user_id, p_type::booking_type, p_item_id, v_item_name,
    p_start_date, p_end_date, v_qty, v_subtotal, 'pending', p_details,
    v_discount_id, v_discount_amount, v_subtotal - v_discount_amount,
    v_pickup_address, v_pickup_city, v_pickup_notes, v_pickup_lat, v_pickup_lng, v_pickup_time,
    v_terms, CASE WHEN v_terms THEN now() ELSE NULL END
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

-- ------------------------------------------------------------
-- C1. release_booking_inventory — kembalikan stok, idempoten.
--     Akses dikendalikan lewat GRANT EXECUTE (hanya service_role +
--     pemanggilan internal dari RPC SECURITY DEFINER milik postgres):
--     pelanggan TIDAK bisa memanggilnya langsung.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_booking_inventory(p_booking_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_room_id uuid;
  v_stay_date date;
  v_nights integer;
BEGIN
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_booking.inventory_released THEN
    RETURN true; -- sudah pernah dilepas (idempoten)
  END IF;

  IF v_booking.type = 'bus' AND v_booking.start_date IS NOT NULL THEN
    UPDATE public.bus_inventory
    SET seats_booked = GREATEST(seats_booked - v_booking.quantity, 0)
    WHERE bus_id = v_booking.item_id::uuid
      AND travel_date = v_booking.start_date;
  ELSIF v_booking.type = 'hotel'
    AND v_booking.start_date IS NOT NULL AND v_booking.end_date IS NOT NULL THEN
    v_room_id := NULLIF(btrim(COALESCE(v_booking.details->>'room_id', '')), '')::uuid;
    IF v_room_id IS NOT NULL THEN
      FOR v_stay_date IN
        SELECT d::date
        FROM generate_series(v_booking.start_date, v_booking.end_date - 1, '1 day'::interval) d
      LOOP
        UPDATE public.room_inventory
        SET rooms_booked = GREATEST(rooms_booked - v_booking.quantity, 0)
        WHERE room_id = v_room_id AND stay_date = v_stay_date;
      END LOOP;
    END IF;
    v_nights := GREATEST(COALESCE(v_booking.end_date - v_booking.start_date, 0), 0);
    IF v_nights = 0 THEN
      NULL;
    END IF;
  END IF;

  UPDATE public.bookings
  SET inventory_released = true
  WHERE id = p_booking_id;

  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.release_booking_inventory(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.release_booking_inventory(uuid) FROM authenticated, anon;
GRANT EXECUTE ON FUNCTION public.release_booking_inventory(uuid) TO service_role;

-- ------------------------------------------------------------
-- C2. cancel_own_booking (perbaruan): set fulfillment + lepas stok
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_own_booking(p_booking_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_discount_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.bookings
  SET status = 'dibatalkan',
      fulfillment_status = 'dibatalkan'
  WHERE id = p_booking_id
    AND user_id = auth.uid()
    AND status = 'pending'
    AND payment_status IN ('unpaid', 'failed', 'expired')
  RETURNING discount_id, id INTO v_discount_id, p_booking_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM public.release_booking_inventory(p_booking_id);

  IF v_discount_id IS NOT NULL THEN
    UPDATE public.discounts
    SET used_count = GREATEST(used_count - 1, 0)
    WHERE id = v_discount_id;
  END IF;

  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_own_booking(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_own_booking(uuid) TO authenticated;

-- ------------------------------------------------------------
-- D1. Ketersediaan kursi bus per tanggal (untuk form pemesanan)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_bus_availability(
  p_bus_id uuid,
  p_date date
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_build_object(
        'opened', i.is_open,
        'seats_total', i.seats_total,
        'seats_booked', i.seats_booked,
        'seats_remaining', GREATEST(i.seats_total - i.seats_booked, 0),
        'seats_taken', COALESCE((
          SELECT jsonb_agg(DISTINCT s)
          FROM public.bookings b
          CROSS JOIN LATERAL jsonb_array_elements_text(
            CASE WHEN jsonb_typeof(b.details->'seats') = 'array'
                 THEN b.details->'seats' ELSE '[]'::jsonb END
          ) AS s
          WHERE b.type = 'bus'
            AND b.item_id = p_bus_id::text
            AND b.start_date = p_date
            AND b.status = 'pending'
            AND b.payment_status IN ('unpaid', 'paid')
        ), '[]'::jsonb)
      )
      FROM public.bus_inventory i
      WHERE i.bus_id = p_bus_id AND i.travel_date = p_date
    ),
    jsonb_build_object(
      'opened', false,
      'seats_total', 0,
      'seats_booked', 0,
      'seats_remaining', 0,
      'seats_taken', '[]'::jsonb
    )
  );
$$;
REVOKE ALL ON FUNCTION public.get_bus_availability(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_bus_availability(uuid, date) TO anon, authenticated;

-- ------------------------------------------------------------
-- D2. Ketersediaan kamar per malam (check-in s/d sebelum check-out)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_room_availability(
  p_room_id uuid,
  p_checkin date,
  p_checkout date
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_build_object(
        'base_price', r.price_per_night,
        'nights_count', GREATEST(p_checkout - p_checkin, 0),
        'nights', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'date', to_char(d::date, 'YYYY-MM-DD'),
            'opened', i.is_open,
            'rooms_total', i.rooms_total,
            'rooms_booked', i.rooms_booked,
            'rooms_remaining', GREATEST(i.rooms_total - i.rooms_booked, 0),
            'price', COALESCE(i.price_override, r.price_per_night)
          ) ORDER BY d)
          FROM generate_series(p_checkin, p_checkout - 1, '1 day'::interval) d
          LEFT JOIN public.room_inventory i
            ON i.room_id = p_room_id AND i.stay_date = d::date
        ), '[]'::jsonb)
      )
      FROM public.rooms r
      WHERE r.id = p_room_id
    ),
    jsonb_build_object(
      'base_price', 0,
      'nights_count', GREATEST(COALESCE(p_checkout - p_checkin, 0), 0),
      'nights', '[]'::jsonb
    )
  );
$$;
REVOKE ALL ON FUNCTION public.get_room_availability(uuid, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_room_availability(uuid, date, date) TO anon, authenticated;
