-- ============================================================
-- Migrasi 0006 — ADMIN, KEAMANAN, DISKON, ULASAN (Akbar Wisata)
-- Jalankan SETELAH 0001, 0002, 0003. Idempoten (aman dijalankan berulang).
--
-- Isi:
--   1. Role admin pada profiles + fungsi is_admin() + pengaman kolom role
--   2. Kolom baru: buses.company_id/facilities/is_active, hotels/rooms/tour_packages.is_active,
--      bookings.discount_id/discount_amount/final_price
--   3. Tabel baru: bus_companies, destinations, discounts, reviews, admin_logs
--   4. RPC: create_booking_secure, preview_discount, cancel_own_booking, admin_set_role
--   5. RLS: tulis katalog/diskon/ulasan hanya admin; baca publik tetap
--   6. GRANT + Storage bucket admin-uploads
-- ============================================================

-- ========== 1. ROLE ADMIN & is_admin() ==========

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'admin', 'superadmin'));

-- Fungsi pengecekan admin (dipakai di RLS policy & aplikasi)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- Pengaman level trigger: role hanya boleh diubah oleh admin/service role
CREATE OR REPLACE FUNCTION public.enforce_profile_role_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin mengubah role pengguna.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_profiles_role_guard ON public.profiles;
CREATE TRIGGER trg_profiles_role_guard
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_profile_role_guard();

-- Ubah role user lain hanya lewat fungsi ini (cek admin + cegah self-demotion
-- saat menjadi satu-satunya admin)
CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_admin_count integer;
BEGIN
  IF v_caller IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.';
  END IF;
  IF p_role NOT IN ('user', 'admin', 'superadmin') THEN
    RAISE EXCEPTION 'Role tidak dikenal.';
  END IF;
  IF p_user_id = v_caller AND p_role = 'user' THEN
    SELECT count(*) INTO v_admin_count
    FROM public.profiles
    WHERE role IN ('admin', 'superadmin') AND id <> v_caller;
    IF v_admin_count = 0 THEN
      RAISE EXCEPTION 'Tidak dapat menurunkan role Anda sendiri karena Anda satu-satunya admin.';
    END IF;
  END IF;
  UPDATE public.profiles
  SET role = p_role, updated_at = now()
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak ditemukan.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_role(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid, text) TO authenticated;

-- ========== 2. TABEL BARU ==========

CREATE TABLE IF NOT EXISTS public.bus_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  tagline text,
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('percent', 'fixed')),
  value numeric NOT NULL CHECK (value > 0),
  applies_to text NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'bus', 'hotel', 'tour')),
  item_id text,
  min_purchase integer NOT NULL DEFAULT 0 CHECK (min_purchase >= 0),
  max_discount integer CHECK (max_discount IS NULL OR max_discount >= 0),
  start_date timestamptz,
  end_date timestamptz,
  quota integer CHECK (quota IS NULL OR quota >= 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discounts_period_check CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('bus', 'hotel', 'tour')),
  item_id text NOT NULL,
  booking_id uuid UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  is_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ========== 3. KOLOM BARU TABEL EXISTING ==========

ALTER TABLE public.buses ADD COLUMN IF NOT EXISTS company_id uuid;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'buses_company_id_fkey'
  ) THEN
    ALTER TABLE public.buses
      ADD CONSTRAINT buses_company_id_fkey
      FOREIGN KEY (company_id) REFERENCES public.bus_companies(id) ON DELETE SET NULL;
  END IF;
END $$;

ALTER TABLE public.buses ADD COLUMN IF NOT EXISTS facilities text[];
ALTER TABLE public.buses ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.tour_packages ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS discount_id uuid;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS discount_amount integer NOT NULL DEFAULT 0;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS final_price integer NOT NULL DEFAULT 0;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_discount_id_fkey'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_discount_id_fkey
      FOREIGN KEY (discount_id) REFERENCES public.discounts(id) ON DELETE SET NULL;
  END IF;
END $$;
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_discount_amount_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_discount_amount_check CHECK (discount_amount >= 0);

-- ========== 4. RLS ==========

ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bus_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

-- 4a. profiles: admin boleh baca semua (tulis role hanya lewat admin_set_role)
DROP POLICY IF EXISTS "Profiles readable by admin" ON public.profiles;
CREATE POLICY "Profiles readable by admin" ON public.profiles
  FOR SELECT USING (public.is_admin());

-- 4b. bookings: admin baca semua & ubah status; user TIDAK bisa insert/update
--     langsung (semua lewat RPC create_booking_secure / cancel_own_booking)
DROP POLICY IF EXISTS "Bookings insertable by owner" ON public.bookings;
DROP POLICY IF EXISTS "Bookings updatable by owner" ON public.bookings;
DROP POLICY IF EXISTS "Bookings readable by admin" ON public.bookings;
CREATE POLICY "Bookings readable by admin" ON public.bookings
  FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Bookings updatable by admin" ON public.bookings;
CREATE POLICY "Bookings updatable by admin" ON public.bookings
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4c. Katalog: tulis hanya admin (baca publik tetap dari 0001)
DROP POLICY IF EXISTS "Buses admin all" ON public.buses;
CREATE POLICY "Buses admin all" ON public.buses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Hotels admin all" ON public.hotels;
CREATE POLICY "Hotels admin all" ON public.hotels
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Rooms admin all" ON public.rooms;
CREATE POLICY "Rooms admin all" ON public.rooms
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Tour packages admin all" ON public.tour_packages;
CREATE POLICY "Tour packages admin all" ON public.tour_packages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4d. destinations & bus_companies: publik baca yang aktif, admin penuh
DROP POLICY IF EXISTS "Destinations readable by everyone" ON public.destinations;
CREATE POLICY "Destinations readable by everyone" ON public.destinations
  FOR SELECT USING (is_active);
DROP POLICY IF EXISTS "Destinations admin all" ON public.destinations;
CREATE POLICY "Destinations admin all" ON public.destinations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Bus companies readable by everyone" ON public.bus_companies;
CREATE POLICY "Bus companies readable by everyone" ON public.bus_companies
  FOR SELECT USING (is_active);
DROP POLICY IF EXISTS "Bus companies admin all" ON public.bus_companies;
CREATE POLICY "Bus companies admin all" ON public.bus_companies
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4e. discounts: publik hanya lihat diskon OTOMATIS (tanpa kode) yang berlaku;
--     kode promo tidak pernah dibaca client (validasi lewat RPC preview_discount);
--     admin kelola penuh
DROP POLICY IF EXISTS "Discounts public automatic" ON public.discounts;
CREATE POLICY "Discounts public automatic" ON public.discounts
  FOR SELECT USING (
    is_active
    AND code IS NULL
    AND (start_date IS NULL OR start_date <= now())
    AND (end_date IS NULL OR end_date >= now())
    AND (quota IS NULL OR used_count < quota)
  );
DROP POLICY IF EXISTS "Discounts admin all" ON public.discounts;
CREATE POLICY "Discounts admin all" ON public.discounts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4f. reviews: publik baca yang tampil; user tulis hanya untuk booking miliknya
--     yang sudah dibayar/selesai; admin bisa semua (sembunyikan/hapus)
DROP POLICY IF EXISTS "Reviews visible to everyone" ON public.reviews;
CREATE POLICY "Reviews visible to everyone" ON public.reviews
  FOR SELECT USING (is_visible);
DROP POLICY IF EXISTS "Reviews readable by owner" ON public.reviews;
CREATE POLICY "Reviews readable by owner" ON public.reviews
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Reviews insertable by owner" ON public.reviews;
CREATE POLICY "Reviews insertable by owner" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND b.user_id = auth.uid()
        AND b.status IN ('dikonfirmasi', 'selesai')
    )
  );
DROP POLICY IF EXISTS "Reviews admin all" ON public.reviews;
CREATE POLICY "Reviews admin all" ON public.reviews
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4g. admin_logs: admin baca & tulis miliknya sendiri
DROP POLICY IF EXISTS "Admin logs readable by admin" ON public.admin_logs;
CREATE POLICY "Admin logs readable by admin" ON public.admin_logs
  FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "Admin logs insertable by admin" ON public.admin_logs;
CREATE POLICY "Admin logs insertable by admin" ON public.admin_logs
  FOR INSERT TO authenticated WITH CHECK (
    public.is_admin() AND admin_id = auth.uid()
  );

-- ========== 5. GRANT ==========

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Katalog: tulis hanya untuk authenticated (dibatasi RLS admin di atas)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.buses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hotels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rooms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tour_packages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.destinations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bus_companies TO authenticated;
GRANT SELECT ON TABLE public.destinations TO anon;
GRANT SELECT ON TABLE public.bus_companies TO anon;

-- Bookings: user tetap bisa baca miliknya; tulis (admin) lewat RLS.
-- INSERT/UPDATE user biasa diblokir policy (tidak ada policy owner lagi).
GRANT SELECT ON TABLE public.bookings TO authenticated;

-- Discounts & reviews
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.discounts TO authenticated;
GRANT SELECT ON TABLE public.reviews TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_logs TO authenticated;

-- Profiles: batasi INSERT/UPDATE ke kolom non-role (pengaman level grant)
REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE INSERT, UPDATE ON TABLE public.profiles FROM authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT INSERT (id, full_name, phone, avatar_url) ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_url, updated_at) ON TABLE public.profiles TO authenticated;

-- ========== 6. RPC PEMESANAN & DISKON ==========
-- Harga akhir SELALU dihitung di server dari katalog, bukan dari client.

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
    discount_id, discount_amount, final_price
  ) VALUES (
    v_user_id, p_type::booking_type, p_item_id, v_item_name,
    p_start_date, p_end_date, v_qty, v_subtotal, 'pending', p_details,
    v_discount_id, v_discount_amount, v_subtotal - v_discount_amount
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

-- Preview diskon (client tidak bisa membaca tabel discounts berisi kode promo)
CREATE OR REPLACE FUNCTION public.preview_discount(
  p_code text,
  p_type text,
  p_amount integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_discount public.discounts%ROWTYPE;
  v_amount integer := 0;
  v_base integer := COALESCE(p_amount, 0);
BEGIN
  IF p_code IS NULL OR btrim(p_code) = '' THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Kode promo kosong.');
  END IF;

  SELECT * INTO v_discount
  FROM public.discounts
  WHERE upper(code) = upper(btrim(p_code));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Kode promo tidak ditemukan.');
  END IF;
  IF NOT v_discount.is_active THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Kode promo tidak aktif.');
  END IF;
  IF v_discount.start_date IS NOT NULL AND v_discount.start_date > now() THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Kode promo belum berlaku.');
  END IF;
  IF v_discount.end_date IS NOT NULL AND v_discount.end_date < now() THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Kode promo sudah berakhir.');
  END IF;
  IF v_discount.quota IS NOT NULL AND v_discount.used_count >= v_discount.quota THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Kode promo sudah habis.');
  END IF;
  IF v_discount.applies_to <> 'all' AND v_discount.applies_to <> p_type THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Promo tidak berlaku untuk jenis pemesanan ini.');
  END IF;
  IF v_discount.min_purchase > v_base THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'Minimal pembelian untuk promo ini adalah Rp' || to_char(v_discount.min_purchase, 'FM999G999G999G999') || '.'
    );
  END IF;

  IF v_discount.type = 'percent' THEN
    v_amount := round(v_base * v_discount.value / 100);
  ELSE
    v_amount := round(v_discount.value);
  END IF;
  IF v_discount.max_discount IS NOT NULL THEN
    v_amount := least(v_amount, v_discount.max_discount);
  END IF;
  v_amount := least(v_amount, v_base);

  RETURN jsonb_build_object(
    'valid', true,
    'discount_id', v_discount.id,
    'name', v_discount.name,
    'code', v_discount.code,
    'discount_amount', v_amount,
    'final_price', v_base - v_amount
  );
END;
$$;
REVOKE ALL ON FUNCTION public.preview_discount(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.preview_discount(text, text, integer) TO authenticated;

-- Batalkan booking milik sendiri (hanya saat pending) + pulihkan kuota promo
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
  SET status = 'dibatalkan'
  WHERE id = p_booking_id
    AND user_id = auth.uid()
    AND status = 'pending'
  RETURNING discount_id INTO v_discount_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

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

-- ========== 7. STORAGE: bucket admin-uploads ==========

INSERT INTO storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
VALUES ('admin-uploads', 'admin-uploads', true,
        ARRAY['image/jpeg', 'image/png', 'image/webp']::text[], 2097152)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  allowed_mime_types = EXCLUDED.allowed_mime_types,
  file_size_limit = EXCLUDED.file_size_limit;

DROP POLICY IF EXISTS "Admin uploads are publicly readable" ON storage.objects;
CREATE POLICY "Admin uploads are publicly readable" ON storage.objects
  FOR SELECT USING (bucket_id = 'admin-uploads');

DROP POLICY IF EXISTS "Admins can upload admin uploads" ON storage.objects;
CREATE POLICY "Admins can upload admin uploads" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'admin-uploads' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update admin uploads" ON storage.objects;
CREATE POLICY "Admins can update admin uploads" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'admin-uploads' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete admin uploads" ON storage.objects;
CREATE POLICY "Admins can delete admin uploads" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'admin-uploads' AND public.is_admin());

-- ========== 8. CARA MENJADIKAN AKUN SEBAGAI ADMIN ==========
-- Tidak ada UI publik untuk ini. Jalankan manual di SQL Editor:
--
--   UPDATE public.profiles
--   SET role = 'admin'
--   WHERE id = (SELECT id FROM auth.users WHERE email = 'EMAIL_ADMIN');
--
-- Ganti EMAIL_ADMIN dengan email pemilik. Login ulang agar sesi baru terbaca.
