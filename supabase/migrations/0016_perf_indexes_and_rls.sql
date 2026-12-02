-- ============================================================
-- Migrasi 0016 — PERFORMA: INDEX + RLS EVALUASI SEKALI (Akbar Wisata)
-- Jalankan SETELAH 0015_bus_terminals.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. Index pendukung filter/order katalog & pesanan yang paling sering
--      dipakai aplikasi. Semua kolom di bawah benar-benar ada di skema.
--   2. Tulis ulang policy RLS yang memanggil public.is_admin() / auth.uid()
--      menjadi (select public.is_admin()) / (select auth.uid()) agar
--      dievaluasi sekali per query, bukan sekali per baris.
--
-- CATATAN: tidak ada perubahan semantik/akses. Hanya bentuk evaluasi dan
-- index. Migrasi lama (0001-0015) tidak diubah.
-- ============================================================

-- ------------------------------------------------------------
-- 1. INDEX
-- ------------------------------------------------------------

-- Katalog bus: filter is_active + urut jadwal.
CREATE INDEX IF NOT EXISTS idx_buses_active_departure
  ON public.buses (is_active, departure_time);

CREATE INDEX IF NOT EXISTS idx_buses_boarding_terminal
  ON public.buses (boarding_terminal_id)
  WHERE boarding_terminal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_buses_dropoff_terminal
  ON public.buses (dropoff_terminal_id)
  WHERE dropoff_terminal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bus_companies_active_name
  ON public.bus_companies (is_active, name);

CREATE INDEX IF NOT EXISTS idx_bus_terminals_active_name
  ON public.bus_terminals (is_active, name);

CREATE INDEX IF NOT EXISTS idx_hotels_active_rating
  ON public.hotels (is_active, rating DESC);

CREATE INDEX IF NOT EXISTS idx_rooms_hotel_active_price
  ON public.rooms (hotel_id, is_active, price_per_night);

CREATE INDEX IF NOT EXISTS idx_rooms_active_price
  ON public.rooms (is_active, price_per_night);

CREATE INDEX IF NOT EXISTS idx_tour_packages_active_price
  ON public.tour_packages (is_active, price);

CREATE INDEX IF NOT EXISTS idx_destinations_active_name
  ON public.destinations (is_active, name);

CREATE INDEX IF NOT EXISTS idx_reviews_item_visible_created
  ON public.reviews (type, item_id, is_visible, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_user_created
  ON public.reviews (user_id, created_at DESC);

-- Pesanan: daftar admin, lookup per item, dan cron booking kedaluwarsa.
CREATE INDEX IF NOT EXISTS idx_bookings_created_at
  ON public.bookings (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_type_item
  ON public.bookings (type, item_id);

CREATE INDEX IF NOT EXISTS idx_bookings_pending_expiry
  ON public.bookings (payment_expires_at)
  WHERE status = 'pending' AND payment_status = 'unpaid';

CREATE INDEX IF NOT EXISTS idx_cs_messages_user_created
  ON public.cs_messages (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_created_at
  ON public.profiles (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_discounts_created_at
  ON public.discounts (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_booking_id
  ON public.payments (booking_id);

-- ------------------------------------------------------------
-- 2. RLS — PROFILES
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Profiles are viewable by owner" ON public.profiles;
CREATE POLICY "Profiles are viewable by owner" ON public.profiles
  FOR SELECT USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Profiles are updatable by owner" ON public.profiles;
CREATE POLICY "Profiles are updatable by owner" ON public.profiles
  FOR UPDATE USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Profiles can be inserted by auth user" ON public.profiles;
CREATE POLICY "Profiles can be inserted by auth user" ON public.profiles
  FOR INSERT WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Profiles readable by admin" ON public.profiles;
CREATE POLICY "Profiles readable by admin" ON public.profiles
  FOR SELECT USING ((select public.is_admin()));

-- ------------------------------------------------------------
-- 3. RLS — BOOKINGS
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Bookings viewable by owner" ON public.bookings;
CREATE POLICY "Bookings viewable by owner" ON public.bookings
  FOR SELECT USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Bookings insertable by owner" ON public.bookings;
CREATE POLICY "Bookings insertable by owner" ON public.bookings
  FOR INSERT WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Bookings updatable by owner" ON public.bookings;
CREATE POLICY "Bookings updatable by owner" ON public.bookings
  FOR UPDATE USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Bookings readable by admin" ON public.bookings;
CREATE POLICY "Bookings readable by admin" ON public.bookings
  FOR SELECT USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Bookings updatable by admin" ON public.bookings;
CREATE POLICY "Bookings updatable by admin" ON public.bookings
  FOR UPDATE USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

-- ------------------------------------------------------------
-- 4. RLS — CS MESSAGES
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "CS messages insertable" ON public.cs_messages;
CREATE POLICY "CS messages insertable" ON public.cs_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = (select auth.uid()));

DROP POLICY IF EXISTS "CS messages viewable by owner or admin" ON public.cs_messages;
CREATE POLICY "CS messages viewable by owner or admin" ON public.cs_messages
  FOR SELECT TO authenticated
  USING ((select public.is_admin()) OR (select auth.uid()) = user_id);

DROP POLICY IF EXISTS "CS messages updatable by admin" ON public.cs_messages;
CREATE POLICY "CS messages updatable by admin" ON public.cs_messages
  FOR UPDATE TO authenticated
  USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "CS messages deletable by admin" ON public.cs_messages;
CREATE POLICY "CS messages deletable by admin" ON public.cs_messages
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- ------------------------------------------------------------
-- 5. RLS — KATALOG PUBLIK (tulis hanya admin)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Buses admin all" ON public.buses;
CREATE POLICY "Buses admin all" ON public.buses
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Hotels admin all" ON public.hotels;
CREATE POLICY "Hotels admin all" ON public.hotels
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Rooms admin all" ON public.rooms;
CREATE POLICY "Rooms admin all" ON public.rooms
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Tour packages admin all" ON public.tour_packages;
CREATE POLICY "Tour packages admin all" ON public.tour_packages
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Destinations admin all" ON public.destinations;
CREATE POLICY "Destinations admin all" ON public.destinations
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Bus companies admin all" ON public.bus_companies;
CREATE POLICY "Bus companies admin all" ON public.bus_companies
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Discounts admin all" ON public.discounts;
CREATE POLICY "Discounts admin all" ON public.discounts
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

-- ------------------------------------------------------------
-- 6. RLS — REVIEWS
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Reviews readable by owner" ON public.reviews;
CREATE POLICY "Reviews readable by owner" ON public.reviews
  FOR SELECT USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Reviews insertable by owner" ON public.reviews;
CREATE POLICY "Reviews insertable by owner" ON public.reviews
  FOR INSERT WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND b.user_id = (select auth.uid())
        AND b.status IN ('dikonfirmasi', 'selesai')
    )
  );

DROP POLICY IF EXISTS "Reviews admin all" ON public.reviews;
CREATE POLICY "Reviews admin all" ON public.reviews
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

-- ------------------------------------------------------------
-- 7. RLS — LOG, PEMBAYARAN, VOUCHER, EMAIL
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Admin logs readable by admin" ON public.admin_logs;
CREATE POLICY "Admin logs readable by admin" ON public.admin_logs
  FOR SELECT USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Admin logs insertable by admin" ON public.admin_logs;
CREATE POLICY "Admin logs insertable by admin" ON public.admin_logs
  FOR INSERT TO authenticated
  WITH CHECK ((select public.is_admin()) AND admin_id = (select auth.uid()));

DROP POLICY IF EXISTS "Payments readable by owner" ON public.payments;
CREATE POLICY "Payments readable by owner" ON public.payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payments.booking_id AND b.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Payments readable by admin" ON public.payments;
CREATE POLICY "Payments readable by admin" ON public.payments
  FOR SELECT USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Vouchers viewable by owner" ON public.booking_vouchers;
CREATE POLICY "Vouchers viewable by owner" ON public.booking_vouchers
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_vouchers.booking_id AND b.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Vouchers readable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers readable by admin" ON public.booking_vouchers
  FOR SELECT TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Vouchers insertable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers insertable by admin" ON public.booking_vouchers
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Vouchers updatable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers updatable by admin" ON public.booking_vouchers
  FOR UPDATE TO authenticated
  USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Vouchers deletable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers deletable by admin" ON public.booking_vouchers
  FOR DELETE TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "Email logs readable by admin" ON public.email_logs;
CREATE POLICY "Email logs readable by admin" ON public.email_logs
  FOR SELECT TO authenticated USING ((select public.is_admin()));

-- ------------------------------------------------------------
-- 8. RLS — INVENTORY & TERMINAL
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Bus inventory admin all" ON public.bus_inventory;
CREATE POLICY "Bus inventory admin all" ON public.bus_inventory
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "Room inventory admin all" ON public.room_inventory;
CREATE POLICY "Room inventory admin all" ON public.room_inventory
  FOR ALL USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "bus_terminals_public_read" ON public.bus_terminals;
CREATE POLICY "bus_terminals_public_read" ON public.bus_terminals
  FOR SELECT USING (is_active OR (select public.is_admin()));

DROP POLICY IF EXISTS "bus_terminals_admin_write" ON public.bus_terminals;
CREATE POLICY "bus_terminals_admin_write" ON public.bus_terminals
  FOR ALL TO authenticated
  USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));

-- ------------------------------------------------------------
-- 9. RLS — STORAGE OBJECTS
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Users can upload own avatar" ON storage.objects;
CREATE POLICY "Users can upload own avatar" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
CREATE POLICY "Users can delete own avatar" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "Admins can upload admin uploads" ON storage.objects;
CREATE POLICY "Admins can upload admin uploads" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'admin-uploads' AND (select public.is_admin()));

DROP POLICY IF EXISTS "Admins can update admin uploads" ON storage.objects;
CREATE POLICY "Admins can update admin uploads" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'admin-uploads' AND (select public.is_admin()));

DROP POLICY IF EXISTS "Admins can delete admin uploads" ON storage.objects;
CREATE POLICY "Admins can delete admin uploads" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'admin-uploads' AND (select public.is_admin()));

DROP POLICY IF EXISTS "Admins can upload vouchers" ON storage.objects;
CREATE POLICY "Admins can upload vouchers" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vouchers' AND (select public.is_admin()));

DROP POLICY IF EXISTS "Admins can update vouchers" ON storage.objects;
CREATE POLICY "Admins can update vouchers" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'vouchers' AND (select public.is_admin()));

DROP POLICY IF EXISTS "Admins can delete vouchers" ON storage.objects;
CREATE POLICY "Admins can delete vouchers" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'vouchers' AND (select public.is_admin()));

-- ============================================================
-- SELESAI 0016
-- ============================================================
