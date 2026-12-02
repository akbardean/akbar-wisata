-- ============================================================
-- 0009_pickup_and_perf.sql
-- A. Titik penjemputan untuk booking tour
-- B. Index performa untuk katalog & pesanan
-- ============================================================

-- ------------------------------------------------------------
-- A1. Kolom titik penjemputan pada bookings
-- ------------------------------------------------------------
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS pickup_address text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS pickup_city text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS pickup_notes text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS pickup_lat numeric;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS pickup_lng numeric;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS pickup_time time;

-- Alamat wajib minimal 10 karakter bila diisi (tebus di semua tipe)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'bookings_pickup_address_len'
      AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_pickup_address_len
      CHECK (pickup_address IS NULL OR length(btrim(pickup_address)) >= 10);
  END IF;
END $$;

-- ------------------------------------------------------------
-- A2. create_booking_secure (signature TIDAK berubah; isi baru)
--     Pickup dibaca dari p_details JSONB; untuk tipe tour wajib.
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
  v_subtotal integer;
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
    v_subtotal := v_unit_price * v_qty;
  ELSIF p_type = 'hotel' THEN
    -- p_details: { room_id, rooms, nights }
    SELECT r.name, r.price_per_night INTO v_item_name, v_unit_price
    FROM public.rooms r
    JOIN public.hotels h ON h.id = r.hotel_id
    WHERE r.id::text = (p_details->>'room_id')
      AND r.is_active AND h.is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Kamar tidak ditemukan atau sudah tidak aktif.';
    END IF;
    v_nights := GREATEST(COALESCE((p_details->>'nights')::integer, 1), 1);
    v_qty := GREATEST(COALESCE((p_details->>'rooms')::integer, 1), 1);
    v_subtotal := v_unit_price * v_nights * v_qty;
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
    pickup_address, pickup_city, pickup_notes, pickup_lat, pickup_lng, pickup_time
  ) VALUES (
    v_user_id, p_type::booking_type, p_item_id, v_item_name,
    p_start_date, p_end_date, v_qty, v_subtotal, 'pending', p_details,
    v_discount_id, v_discount_amount, v_subtotal - v_discount_amount,
    v_pickup_address, v_pickup_city, v_pickup_notes, v_pickup_lat, v_pickup_lng, v_pickup_time
  )
  RETURNING id INTO v_booking_id;

  IF v_discount_id IS NOT NULL THEN
    UPDATE public.discounts SET used_count = used_count + 1 WHERE id = v_discount_id;
  END IF;

  RETURN v_booking_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_booking_secure(text, text, date, date, integer, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking_secure(text, text, date, date, integer, jsonb, text) TO authenticated;

-- ------------------------------------------------------------
-- A3. RPC update_booking_pickup
--     User TIDAK punya policy INSERT/UPDATE bookings (lihat 0002/0006),
--     jadi ubah pickup wajib lewat SECURITY DEFINER ini.
--     Hanya booking milik sendiri, tipe tour, dan masih unpaid.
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

-- Catatan grant: GRANT SELECT, INSERT, UPDATE pada bookings sudah ada di 0002
-- untuk authenticated, tetapi RLS tidak punya policy INSERT/UPDATE untuk owner
-- (dihapus di 0006) sehingga update kolom pickup hanya mungkin lewat RPC di atas.
-- Kolom baru ikut tercakup grant tabel yang sudah ada, tidak ada konflik policy.

-- ------------------------------------------------------------
-- A4. Trigger: kunci kolom pickup setelah pembayaran (paid)
--     Webhook/admin tidak mengubah pickup, jadi lolos dengan aman.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_booking_pickup_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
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

-- ------------------------------------------------------------
-- B. Index performa
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_buses_route
  ON public.buses (origin, destination, departure_time, company_id, is_active);

CREATE INDEX IF NOT EXISTS idx_hotels_city_active
  ON public.hotels (city, is_active);

CREATE INDEX IF NOT EXISTS idx_tour_packages_lookup
  ON public.tour_packages (slug, destination, is_active);

CREATE INDEX IF NOT EXISTS idx_bookings_user_created
  ON public.bookings (user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_bookings_payment_status
  ON public.bookings (payment_status);

CREATE INDEX IF NOT EXISTS idx_reviews_item_type
  ON public.reviews (item_id, type);

CREATE INDEX IF NOT EXISTS idx_discounts_active_dates
  ON public.discounts (is_active, start_date, end_date);
