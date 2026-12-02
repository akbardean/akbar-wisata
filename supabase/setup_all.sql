-- ============================================================
-- Akbar Wisata — SETUP ALL (siap tempel sekali jalan)
-- Urutan: 0001_schema.sql -> 0002_grants_and_policies.sql ->
--         0003_google_profile.sql -> seed.sql -> 0006_admin.sql ->
--         0007_payments.sql -> 0008_bus_data.sql -> seed_buses.sql ->
--         0009_pickup_and_perf.sql -> 0010_cs_admin.sql ->
--         0011_fulfillment_vouchers.sql -> 0012_email_logs.sql ->
--         0013_inventory.sql -> 0014_refunds.sql -> 0015_bus_terminals.sql ->
--         0016_perf_indexes_and_rls.sql -> 0017_terms_and_legal.sql ->
--         0018_roles_admin_only.sql -> 0019_tour_pickup_times.sql ->
--         0020_phone_otp_verification.sql -> 0021_admin_revenue_summary.sql ->
--         0022_admin_revenue_report.sql -> 0023_security_hardening.sql
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query
--             -> tempel seluruh isi file ini -> Run
-- Catatan: jalankan pada project/database yang masih baru.
--          Menjalankan ulang akan error "already exists" pada
--          CREATE TYPE / CREATE TABLE (perilaku normal).
-- ============================================================

-- ========== BAGIAN 1/5 : SCHEMA (0001_schema.sql) ==========
-- Enums
CREATE TYPE booking_type AS ENUM ('bus', 'hotel', 'tour');
CREATE TYPE booking_status AS ENUM ('pending', 'dikonfirmasi', 'selesai', 'dibatalkan');

-- Profiles
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Function & trigger untuk update_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_profiles_updated_at
BEFORE UPDATE ON profiles
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

-- Buses
CREATE TABLE buses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  class text NOT NULL,
  origin text NOT NULL,
  destination text NOT NULL,
  departure_time time NOT NULL,
  arrival_time time NOT NULL,
  price integer NOT NULL CHECK (price >= 0),
  total_seats integer NOT NULL CHECK (total_seats > 0),
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Hotels
CREATE TABLE hotels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text NOT NULL,
  address text NOT NULL,
  description text,
  rating numeric(2,1) NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  image_url text,
  facilities jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Rooms
CREATE TABLE rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  price_per_night integer NOT NULL CHECK (price_per_night >= 0),
  capacity integer NOT NULL CHECK (capacity > 0),
  stock integer NOT NULL CHECK (stock >= 0),
  image_url text
);

-- Tour Packages
CREATE TABLE tour_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  destination text NOT NULL,
  duration text NOT NULL,
  price integer NOT NULL CHECK (price >= 0),
  description text,
  itinerary jsonb DEFAULT '[]'::jsonb,
  includes jsonb DEFAULT '[]'::jsonb,
  excludes jsonb DEFAULT '[]'::jsonb,
  images jsonb DEFAULT '[]'::jsonb,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Bookings
CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type booking_type NOT NULL,
  item_id text NOT NULL,
  item_name text,
  start_date date,
  end_date date,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  total_price integer NOT NULL CHECK (total_price >= 0),
  status booking_status NOT NULL DEFAULT 'pending',
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- CS Messages
CREATE TABLE cs_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS (aman untuk development; sesuaikan untuk produksi)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE cs_messages ENABLE ROW LEVEL SECURITY;

-- Profiles: user hanya bisa melihat & mengupdate profil sendiri
CREATE POLICY "Profiles are viewable by owner" ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Profiles are updatable by owner" ON profiles
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Profiles can be inserted by auth user" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Bookings: user hanya mengelola booking miliknya
CREATE POLICY "Bookings viewable by owner" ON bookings
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Bookings insertable by owner" ON bookings
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Bookings updatable by owner" ON bookings
  FOR UPDATE USING (auth.uid() = user_id);

-- CS Messages: bisa insert (semua terautentikasi/tamu tergantung kebutuhan), view terbatas untuk admin
CREATE POLICY "CS messages insertable" ON cs_messages
  FOR INSERT WITH CHECK (true);
CREATE POLICY "CS messages viewable by owner or admin" ON cs_messages
  FOR SELECT USING (auth.uid() = user_id);

-- Data publik bisa dibaca siapa saja (catalog)
ALTER TABLE buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE tour_packages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Buses readable by everyone" ON buses FOR SELECT USING (true);
CREATE POLICY "Hotels readable by everyone" ON hotels FOR SELECT USING (true);
CREATE POLICY "Rooms readable by everyone" ON rooms FOR SELECT USING (true);
CREATE POLICY "Tour packages readable by everyone" ON tour_packages FOR SELECT USING (true);

-- Trigger untuk auto-create profile saat user register
-- (diperbarui oleh 0003_google_profile.sql: dukungan metadata Google/OAuth)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
      NULLIF(NEW.raw_user_meta_data->>'name', ''),
      split_part(NEW.email, '@', 1)
    ),
    NULLIF(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture'
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========== BAGIAN 2/5 : GRANT & STORAGE (0002_grants_and_policies.sql) ==========
-- Migrasi 0002 — GRANT & Policy Tambahan (Akbar Wisata)
-- Jalankan SETELAH 0001_schema.sql. Idempoten (aman dijalankan berulang).
--
-- Latar belakang: opsi "Automatically expose new tables" dimatikan, sehingga
-- tabel baru tidak otomatis mendapat GRANT ke role anon/authenticated.
-- Tanpa GRANT di bawah, PostgREST akan menolak semua akses (42501 permission denied),
-- meskipun RLS policy sudah benar.

-- 1) Akses schema
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 2) Data katalog publik: hanya baca
GRANT SELECT ON TABLE public.buses TO anon, authenticated;
GRANT SELECT ON TABLE public.hotels TO anon, authenticated;
GRANT SELECT ON TABLE public.rooms TO anon, authenticated;
GRANT SELECT ON TABLE public.tour_packages TO anon, authenticated;

-- 3) Data milik user (dibatasi RLS: hanya baris miliknya)
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.bookings TO authenticated;

-- 4) Pesan customer service: tamu (anon) & user login boleh mengirim
GRANT INSERT ON TABLE public.cs_messages TO anon, authenticated;

-- 5) Storage bucket "avatars" untuk unggah foto profil (lib/actions/auth.ts)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Policy storage.objects (idempoten: drop lalu buat ulang)
DROP POLICY IF EXISTS "Avatars are publicly readable" ON storage.objects;
CREATE POLICY "Avatars are publicly readable" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload own avatar" ON storage.objects;
CREATE POLICY "Users can upload own avatar" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
CREATE POLICY "Users can delete own avatar" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ========== BAGIAN 3/5 : PROFIL GOOGLE/OAuth (0003_google_profile.sql) ==========
-- Backfill user lama: isi avatar_url/full_name dari metadata auth bila kosong.
-- (Definisi trigger handle_new_user sudah diperbarui di Bagian 1 di atas.)
UPDATE public.profiles p
SET
  avatar_url = COALESCE(
    p.avatar_url,
    NULLIF(u.raw_user_meta_data->>'avatar_url', ''),
    NULLIF(u.raw_user_meta_data->>'picture', '')
  ),
  full_name = COALESCE(
    p.full_name,
    NULLIF(u.raw_user_meta_data->>'full_name', ''),
    NULLIF(u.raw_user_meta_data->>'name', ''),
    split_part(u.email, '@', 1)
  )
FROM auth.users u
WHERE p.id = u.id
  AND (
    (p.avatar_url IS NULL AND u.raw_user_meta_data->>'avatar_url' IS NOT NULL)
    OR (p.avatar_url IS NULL AND u.raw_user_meta_data->>'picture' IS NOT NULL)
    OR (p.full_name IS NULL AND u.raw_user_meta_data->>'full_name' IS NOT NULL)
    OR (p.full_name IS NULL AND u.raw_user_meta_data->>'name' IS NOT NULL)
  );

-- ========== BAGIAN 4/5 : SEED DATA (seed.sql) ==========
-- Seed Data Akbar Wisata
-- Jalankan setelah 0001_schema.sql dan 0002_grants_and_policies.sql

-- Buses
INSERT INTO buses (id, name, class, origin, destination, departure_time, arrival_time, price, total_seats, image_url)
VALUES
  ('00000000-0000-0000-0000-000000000101', 'Akbar Express', 'Eksekutif', 'Jakarta', 'Bandung', '06:00', '09:00', 180000, 40, 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000102', 'Sinar Jaya Prima', 'Bisnis', 'Jakarta', 'Yogyakarta', '07:30', '15:00', 320000, 36, 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000103', 'Bintang Timur', 'Eksekutif', 'Bandung', 'Yogyakarta', '09:00', '16:00', 290000, 40, 'https://images.unsplash.com/photo-1501585727743-e06b30707b4b?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000104', 'Gunung Raya', 'Ekonomi', 'Medan', 'Parapat', '07:00', '13:00', 110000, 48, 'https://images.unsplash.com/photo-1529426301869-82f4d98d3d81?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000105', 'Lombok Express', 'Bisnis', 'Mataram', 'Senggigi', '08:00', '10:00', 85000, 30, 'https://images.unsplash.com/photo-1502791451862-7bd8c1df43a7?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000106', 'Bali Trans', 'Eksekutif', 'Denpasar', 'Ubud', '09:30', '11:00', 120000, 32, 'https://images.unsplash.com/photo-1519451241324-20b4ea2c4220?auto=format&fit=crop&w=1200&q=80')
ON CONFLICT (id) DO NOTHING;

-- Hotels
INSERT INTO hotels (id, name, city, address, description, rating, image_url, facilities)
VALUES
  ('00000000-0000-0000-0000-000000000201', 'Grand Akbar Hotel', 'Bandung', 'Jl. Merdeka No. 100, Bandung', 'Hotel bintang 5 dengan lokasi strategis di pusat kota Bandung.', 4.9, 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80', '["WiFi", "Kolam Renang", "Parkir Gratis", "Restoran", "Gym"]'::jsonb),
  ('00000000-0000-0000-0000-000000000202', 'Java Heritage', 'Yogyakarta', 'Jl. Malioboro 25, Yogyakarta', 'Hotel nyaman dengan suasana jawa klasik, dekat Malioboro.', 4.8, 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80', '["WiFi", "Spa", "AC", "Restoran", "Ruang Rapat"]'::jsonb),
  ('00000000-0000-0000-0000-000000000203', 'Sanur Beach Resort', 'Bali', 'Jl. Danau Tamblingan 123, Sanur', 'Resort tepi pantai dengan pemandangan laut yang menakjubkan.', 4.9, 'https://images.unsplash.com/photo-1501117716987-c8e6f1c99516?auto=format&fit=crop&w=1200&q=80', '["WiFi", "Kolam Renang", "Pantai Privat", "Sarapan", "Bar"]'::jsonb),
  ('00000000-0000-0000-0000-000000000204', 'Medan Plaza Inn', 'Medan', 'Jl. Diponegoro 45, Medan', 'Hotel nyaman dan ekonomis, dekat pusat perbelanjaan.', 4.6, 'https://images.unsplash.com/photo-1496417263034-38ec4f0b665a?auto=format&fit=crop&w=1200&q=80', '["WiFi", "AC", "Parkir", "Restoran"]'::jsonb),
  ('00000000-0000-0000-0000-000000000205', 'Senggigi Oasis', 'Lombok', 'Jl. Raya Senggigi Km 5, Lombok', 'Oasis ketenangan dengan view Gunung Agung yang indah.', 4.7, 'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1200&q=80', '["WiFi", "Kolam Renang", "Spa", "Bar", "Resto"]'::jsonb),
  ('00000000-0000-0000-0000-000000000206', 'Mataram Suites', 'Mataram', 'Jl. Pejanggik 10, Mataram', 'Suites modern dan luas untuk perjalanan keluarga.', 4.7, 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80', '["WiFi", "AC", "Parkir", "Family Room", "Resto"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Rooms
INSERT INTO rooms (id, hotel_id, name, price_per_night, capacity, stock, image_url)
VALUES
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000201', 'Deluxe King', 850000, 2, 10, 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000201', 'Executive Suite', 1450000, 3, 4, 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000303', '00000000-0000-0000-0000-000000000202', 'Javanese Superior', 650000, 2, 15, 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000304', '00000000-0000-0000-0000-000000000203', 'Ocean View', 1750000, 2, 6, 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000305', '00000000-0000-0000-0000-000000000203', 'Beach Bungalow', 2250000, 4, 3, 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000306', '00000000-0000-0000-0000-000000000204', 'Standard Double', 375000, 2, 20, 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000307', '00000000-0000-0000-0000-000000000205', 'Garden Villa', 1250000, 2, 8, 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80'),
  ('00000000-0000-0000-0000-000000000308', '00000000-0000-0000-0000-000000000206', 'Family Suite', 950000, 4, 5, 'https://images.unsplash.com/photo-1505692794403-34d4982f88aa?auto=format&fit=crop&w=1200&q=80')
ON CONFLICT (id) DO NOTHING;

-- Tour Packages
INSERT INTO tour_packages (id, slug, title, destination, duration, price, description, itinerary, includes, excludes, images, image_url)
VALUES
  ('00000000-0000-0000-0000-000000000401', 'bali-paradise-4d3n', 'Bali Paradise 4 Hari 3 Malam', 'Bali', '4 Hari 3 Malam', 3250000, 'Eksplorasi Ubud, Kuta, Tanah Lot, dan Pantai Pandawa dengan akomodasi nyaman.', '[{"day": "Hari 1", "title": "Kedatangan & Ubud", "description": "Welcome drink, explore Monkey Forest & art market."}, {"day": "Hari 2", "title": "Kintamani & Tanah Lot", "description": "Gunung Batur, Pura Tanah Lot saat sunset."}, {"day": "Hari 3", "title": "Pantai & Shopping", "description": "Pantai Pandawa, GWK, pusat oleh-oleh."}, {"day": "Hari 4", "title": "Check Out", "description": "Transfer ke bandara untuk keberangkatan."}]'::jsonb, '["Hotel 3 malam", "Transport AC", "Makan pagi", "Guide", "Tiket wisata"]'::jsonb, '["Tiket pesawat", "Makan siang/malam", "Pengeluaran pribadi"]'::jsonb, '["https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80", "/images/destinations/bali.jpg"]'::jsonb, '/images/destinations/bali.jpg'),
  ('00000000-0000-0000-0000-000000000402', 'yogyakarta-culture-3d2n', 'Jogja Culture Tour 3 Hari 2 Malam', 'Yogyakarta', '3 Hari 2 Malam', 1950000, 'Kunjungi Candi Borobudur, Prambanan, Keraton, serta Malioboro yang khas.', '[{"day": "Hari 1", "title": "Kedatangan & Malioboro", "description": "City tour pusat kota Jogja & kuliner."}, {"day": "Hari 2", "title": "Borobudur & Kraton", "description": "Sunrise Borobudur, Taman Sari & Keraton."}, {"day": "Hari 3", "title": "Prambanan", "description": "Candi Prambanan lalu transfer bandara/stasiun."}]'::jsonb, '["Hotel 2 malam", "Transport AC", "Makan pagi", "Guide", "Tiket masuk"]'::jsonb, '["Tiket pesawat/kereta", "Makan siang/malam", "Belanja pribadi"]'::jsonb, '["/images/destinations/yogyakarta.jpg"]'::jsonb, '/images/destinations/yogyakarta.jpg'),
  ('00000000-0000-0000-0000-000000000403', 'bandung-city-break-2d1n', 'Bandung City Break 2 Hari 1 Malam', 'Bandung', '2 Hari 1 Malam', 850000, 'Cihampelas, Braga, Lembang, Farmhouse & Factory Outlet.', '[{"day": "Hari 1", "title": "Braga & Kuliner", "description": "Jelajahi Jalan Braga dan wisata belanja."}, {"day": "Hari 2", "title": "Lembang & Farmhouse", "description": "Kunjungi Farmhouse Lembang lalu pulang."}]'::jsonb, '["Hotel 1 malam", "Transport AC", "Makan pagi", "Guide"]'::jsonb, '["Tiket masuk beberapa spot", "Makan siang/malam", "Tips"]'::jsonb, '["/images/destinations/bandung.jpg"]'::jsonb, '/images/destinations/bandung.jpg'),
  ('00000000-0000-0000-0000-000000000404', 'lombok-beach-4d3n', 'Lombok Beach Escape 4 Hari 3 Malam', 'Lombok', '4 Hari 3 Malam', 2850000, 'Gili Trawangan, Pink Beach, Bukit Merese & Pantai Kuta Lombok.', '[{"day": "Hari 1", "title": "Kedatangan", "description": "Check in hotel & free time di Senggigi."}, {"day": "Hari 2", "title": "Gili Trawangan", "description": "Snorkeling, cycling & sunset."}, {"day": "Hari 3", "title": "Pink Beach & Kuta", "description": "Eksplorasi pesisir eksotis."}, {"day": "Hari 4", "title": "Check Out", "description": "Transfer ke bandara."}]'::jsonb, '["Hotel 3 malam", "Speedboat", "Transport AC", "Makan pagi", "Guide"]'::jsonb, '["Tiket pesawat", "Snorkeling gear tambahan", "Pengeluaran pribadi"]'::jsonb, '["/images/destinations/lombok.jpg"]'::jsonb, '/images/destinations/lombok.jpg'),
  ('00000000-0000-0000-0000-000000000405', 'medan-danau-toba-2d1n', 'Medan - Parapat - Danau Toba 2D1N', 'Danau Toba', '2 Hari 1 Malam', 1250000, 'Keliling Danau Toba & Pulau Samosir dengan pemandangan alam spektakuler.', '[{"day": "Hari 1", "title": "Medan - Parapat", "description": "Perjalanan via Pematang Siantar ke Parapat."}, {"day": "Hari 2", "title": "Samosir - Medan", "description": "Tour Pulau Samosir lalu kembali."}]'::jsonb, '["Hotel 1 malam", "Transport AC", "Makan pagi", "Kapal ferry", "Guide"]'::jsonb, '["Tiket pesawat", "Makan siang/malam", "Oleh-oleh"]'::jsonb, '["/images/destinations/danau-toba.jpg"]'::jsonb, '/images/destinations/danau-toba.jpg'),
  ('00000000-0000-0000-0000-000000000406', 'danau-toba-escape-3d2n', 'Danau Toba Escape 3 Hari 2 Malam', 'Danau Toba', '3 Hari 2 Malam', 1750000, 'Nikmati keindahan Danau Toba, Pulau Samosir, dan budaya Batak yang memukau.', '[{"day": "Hari 1", "title": "Parapat", "description": "Perjalanan dari Medan ke Parapat, menginap tepi Danau Toba."}, {"day": "Hari 2", "title": "Pulau Samosir", "description": "City tour Samosir: Tomok, Ambarita, dan tarian Batak."}, {"day": "Hari 3", "title": "Bukit Holbung", "description": "Menyaksikan panorama Bukit Holbung lalu kembali ke Medan."}]'::jsonb, '["Hotel 2 malam", "Transport AC", "Kapal penyeberangan", "Guide", "Sarapan"]'::jsonb, '["Tiket pesawat", "Makan siang & malam", "Pengeluaran pribadi"]'::jsonb, '["/images/destinations/danau-toba.jpg"]'::jsonb, '/images/destinations/danau-toba.jpg')
ON CONFLICT (id) DO NOTHING;


-- ========== BAGIAN 5/5 : ADMIN, KEAMANAN, DISKON, ULASAN (0006_admin.sql) ==========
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


-- ========== BAGIAN 6/6 : PEMBAYARAN MIDTRANS SNAP (0007_payments.sql) ==========
-- ============================================================
-- Migrasi 0007 — PEMBAYARAN MIDTRANS SNAP (Akbar Wisata)
-- Jalankan SETELAH 0001, 0002, 0003, 0006. Idempoten (aman dijalankan berulang).
--
-- Isi:
--   1. Kolom pembayaran pada bookings: payment_status, payment_method,
--      order_id (unique), snap_token, paid_at, payment_expires_at
--   2. Tabel payments (riwayat notifikasi/status transaksi Midtrans)
--   3. RLS: user baca payments miliknya lewat booking, admin baca semua,
--      tulis hanya via service role
--   4. GRANT SELECT payments (tabel baru tidak auto-expose)
--   5. Trigger guard: user tidak bisa mengubah status pembayaran/pesanan
--      lewat client (kecuali cancel_own_booking untuk pemilik)
--   6. Index pada bookings.order_id dan payments.order_id
-- ============================================================

-- ========== 1. KOLOM PEMBAYARAN PADA bookings ==========

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid';
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_payment_status_check
  CHECK (payment_status IN ('unpaid', 'paid', 'failed', 'expired', 'refunded'));

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_method text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS order_id text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS snap_token text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS payment_expires_at timestamptz;

-- order_id unik (dipakai sebagai kunci pencarian webhook & cegah duplikasi)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_order_id_key'
  ) THEN
    ALTER TABLE public.bookings ADD CONSTRAINT bookings_order_id_key UNIQUE (order_id);
  END IF;
END $$;

-- ========== 2. TABEL payments ==========

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  order_id text NOT NULL,
  gross_amount integer,
  payment_type text,
  transaction_status text,
  raw_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- order_id unik = kunci idempotensi upsert dari webhook & status-route
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payments_order_id_key'
  ) THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_order_id_key UNIQUE (order_id);
  END IF;
END $$;

-- ========== 3. RLS payments ==========

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- User hanya membaca pembayaran miliknya (lewat booking)
DROP POLICY IF EXISTS "Payments readable by owner" ON public.payments;
CREATE POLICY "Payments readable by owner" ON public.payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payments.booking_id
        AND b.user_id = auth.uid()
    )
  );

-- Admin membaca semua
DROP POLICY IF EXISTS "Payments readable by admin" ON public.payments;
CREATE POLICY "Payments readable by admin" ON public.payments
  FOR SELECT USING (public.is_admin());

-- Tidak ada policy INSERT/UPDATE/DELETE untuk authenticated:
-- penulisan hanya lewat service role (BYPASSRLS) di API route server.

-- ========== 4. GRANT ==========

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.payments TO authenticated;

-- ========== 5. TRIGGER GUARD BOOKINGS ==========

-- User (non-admin) tidak boleh mengubah kolom pembayaran/status pesanan
-- lewat client. Webhook & status-route memakai service role (auth.uid() NULL)
-- sehingga lolos; admin lolos lewat is_admin(); pemilik masih bisa membatalkan
-- booking pending-nya sendiri lewat RPC cancel_own_booking.
CREATE OR REPLACE FUNCTION public.enforce_booking_payment_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.payment_status IS DISTINCT FROM OLD.payment_status
      OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
      OR NEW.order_id IS DISTINCT FROM OLD.order_id
      OR NEW.snap_token IS DISTINCT FROM OLD.snap_token
      OR NEW.paid_at IS DISTINCT FROM OLD.paid_at
      OR NEW.payment_expires_at IS DISTINCT FROM OLD.payment_expires_at
      OR NEW.status IS DISTINCT FROM OLD.status
    THEN
      -- Izinkan pembatalan oleh pemilik (jalur cancel_own_booking):
      -- pending -> dibatalkan, tanpa menyentuh kolom pembayaran.
      IF NOT (
        OLD.status = 'pending'
        AND NEW.status = 'dibatalkan'
        AND NEW.user_id = auth.uid()
        AND NEW.payment_status IS NOT DISTINCT FROM OLD.payment_status
        AND NEW.payment_method IS NOT DISTINCT FROM OLD.payment_method
        AND NEW.order_id IS NOT DISTINCT FROM OLD.order_id
        AND NEW.snap_token IS NOT DISTINCT FROM OLD.snap_token
        AND NEW.paid_at IS NOT DISTINCT FROM OLD.paid_at
        AND NEW.payment_expires_at IS NOT DISTINCT FROM OLD.payment_expires_at
      ) THEN
        RAISE EXCEPTION 'Anda tidak memiliki izin mengubah data pembayaran pesanan ini.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_bookings_payment_guard ON public.bookings;
CREATE TRIGGER trg_bookings_payment_guard
BEFORE UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.enforce_booking_payment_guard();

-- ========== 6. INDEX ==========

CREATE INDEX IF NOT EXISTS idx_bookings_order_id ON public.bookings (order_id);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments (order_id);

-- ============================================================
-- CATATAN
-- - Pembayaran yang gagal/kedaluwarsa HANYA mengubah payment_status;
--   status booking tetap 'pending' sehingga user masih bisa membatalkan
--   sendiri (cancel_own_booking) untuk melepas kuota promo.
-- - Pembayaran berhasil (settlement / capture+accept) men-set
--   payment_status = 'paid', paid_at = now(), dan status = 'dikonfirmasi'.
-- ============================================================


-- ============================================================
-- ========== BAGIAN 7/7 : KOLOM PO BUS (0008_bus_data.sql) ==========
-- ============================================================

-- ============================================================
-- Migrasi 0008 — KOLOM PO BUS (slug, deskripsi, rating) (Akbar Wisata)
-- Jalankan SETELAH 0006 (dan 0007 bila sudah). Idempoten (aman dijalankan berulang).
--
-- Isi:
--   1. Kolom baru bus_companies: slug (unique), description, rating
--   2. Backfill slug sementara dari name (diperbarui oleh seed_buses.sql)
--   3. Index pada slug untuk pencarian
--
-- Catatan: tabel bus_companies & kolom buses.company_id/facilities/is_active
-- sudah dibuat di 0006_admin.sql — TIDAK dibuat ulang di sini.
-- ============================================================

-- ========== 1. KOLOM BARU bus_companies ==========

ALTER TABLE public.bus_companies ADD COLUMN IF NOT EXISTS slug text;
ALTER TABLE public.bus_companies ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.bus_companies ADD COLUMN IF NOT EXISTS rating numeric;

-- Unique constraint pada slug (dibuat sekali, aman diulang)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bus_companies_slug_key'
  ) THEN
    ALTER TABLE public.bus_companies
      ADD CONSTRAINT bus_companies_slug_key UNIQUE (slug);
  END IF;
END $$;

-- ========== 2. BACKFILL SLUG ==========

-- Beri slug sementara pada baris yang belum punya (lower(name) dengan spasi
-- diganti tanda minus). Jika sudah dipakai baris lain, tambahkan potongan id
-- agar tidak bentrok. Seed_buses.sql akan menetapkan slug final untuk
-- 7 PO utama berdasarkan nama.
DO $$
DECLARE
  r record;
  v_base text;
  v_slug text;
BEGIN
  FOR r IN SELECT id, name FROM public.bus_companies WHERE slug IS NULL LOOP
    v_base := lower(regexp_replace(btrim(r.name), '\s+', '-', 'g'));
    IF v_base IS NULL OR v_base = '' THEN
      CONTINUE;
    END IF;
    v_slug := v_base;
    IF EXISTS (
      SELECT 1 FROM public.bus_companies
      WHERE slug = v_slug AND id <> r.id
    ) THEN
      v_slug := v_base || '-' || substr(md5(r.id::text), 1, 8);
    END IF;
    UPDATE public.bus_companies SET slug = v_slug WHERE id = r.id;
  END LOOP;
END $$;

-- ========== 3. INDEX ==========

CREATE INDEX IF NOT EXISTS idx_bus_companies_slug
  ON public.bus_companies (slug);

-- ========== BAGIAN 8/8 : SEED BUS PO (seed_buses.sql) ==========
-- Isi identik dengan supabase/seed_buses.sql � jalankan SETELAH BAGIAN 7/7.
-- Idempoten � aman dijalankan berulang.
-- ============================================================
-- Seed BUS — Perusahaan Otobus (PO) Asli Indonesia (Akbar Wisata)
-- Jalankan SETELAH 0008_bus_data.sql (butuh kolom bus_companies.slug).
-- Idempoten — aman dijalankan berulang.
--
-- Isi:
--   1. Bus dummy lama: nonaktifkan jika sudah pernah dipesan,
--      hapus jika BELUM pernah dipesan
--   2. 7 PO: Sinar Jaya, Rosalia Indah, Harapan Jaya, Haryanto,
--      Gunung Harta, Pahala Kencana, Lorena (nama persis)
--   3. 28 jadwal rute realistis (Jakarta, Bandung, Yogyakarta, Solo,
--      Semarang, Surabaya, Malang, Denpasar) dengan kelas, fasilitas,
--      jam, durasi, jumlah kursi, dan harga Rupiah yang wajar
--
-- Foto armada: image_url diisi NULL — tampilan mengambil foto dari
-- lib/bus-companies.ts (sumber tunggal: /images/bus/<slug>/bus.svg,
-- placeholder sementara yang harus diganti dengan foto asli).
-- ============================================================

-- ========== 1. BUS DUMMY LAMA ==========
-- Bus dummy lama = 6 baris dari supabase/seed.sql (id ...0101 - ...0106).

-- Nonaktifkan yang sudah pernah dipesan (jangan hapus)
UPDATE public.buses b
SET is_active = false
WHERE b.id IN (
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000103',
  '00000000-0000-0000-0000-000000000104',
  '00000000-0000-0000-0000-000000000105',
  '00000000-0000-0000-0000-000000000106'
)
AND EXISTS (
  SELECT 1 FROM public.bookings x
  WHERE x.type = 'bus' AND x.item_id = b.id::text
);

-- Hapus yang belum pernah dipesan
DELETE FROM public.buses b
WHERE b.id IN (
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000103',
  '00000000-0000-0000-0000-000000000104',
  '00000000-0000-0000-0000-000000000105',
  '00000000-0000-0000-0000-000000000106'
)
AND NOT EXISTS (
  SELECT 1 FROM public.bookings x
  WHERE x.type = 'bus' AND x.item_id = b.id::text
);

-- ========== 2. PERUSAHAAN OTOMBUS (PO) ==========
-- Nama persis; upsert berdasarkan nama agar idempoten tanpa bentrok slug.

DO $$
DECLARE
  v_po record;
  v_row record;
  v_first boolean;
BEGIN
  FOR v_po IN
    SELECT * FROM (VALUES
      ('Sinar Jaya', 'sinar-jaya',
       'PO asal Cikarang/Jakarta yang melayani rute Jabodetabek - Jawa - Bali dengan armada ekonomi hingga sleeper.',
       4.7::numeric),
      ('Rosalia Indah', 'rosalia-indah',
       'PO asal Madiun dengan jaringan luas ke Jawa Barat, Tengah, Timur, hingga Bali; terkenal dengan layanan sleeper dan double decker.',
       4.8::numeric),
      ('Harapan Jaya', 'harapan-jaya',
       'PO asal Surabaya yang fokus melayani rute Jawa Timur dan koridor Surabaya - Yogyakarta - Semarang.',
       4.7::numeric),
      ('Haryanto', 'haryanto',
       'PO asal Kediri, Jawa Timur, melayani rute malam Jakarta - Jawa Timur melalui Semarang dan Yogyakarta.',
       4.6::numeric),
      ('Gunung Harta', 'gunung-harta',
       'PO asal Pasuruan, Jawa Timur, dikenal rute Malang - Jakarta dan koneksi ke Bali dengan armada eksekutif.',
       4.5::numeric),
      ('Pahala Kencana', 'pahala-kencana',
       'PO asal Jakarta/Bekasi legendaris untuk rute jauh Jakarta - Jawa - Bali dengan kelas sleeper dan super executive.',
       4.6::numeric),
      ('Lorena', 'lorena',
       'PO asal Cikarang yang melayani koridor Jakarta - Jawa Tengah - Jawa Timur - Bali dengan armada eksekutif dan sleeper.',
       4.7::numeric)
    ) AS t(name, slug, description, rating)
  LOOP
    v_first := true;
    FOR v_row IN
      SELECT id FROM public.bus_companies
      WHERE btrim(name) = btrim(v_po.name)
      ORDER BY (slug = v_po.slug) DESC, created_at, id
    LOOP
      IF v_first THEN
        UPDATE public.bus_companies
        SET slug = v_po.slug,
            description = v_po.description,
            rating = v_po.rating,
            is_active = true
        WHERE id = v_row.id;
        v_first := false;
      END IF;
    END LOOP;

    IF v_first THEN
      INSERT INTO public.bus_companies (name, slug, description, rating)
      VALUES (btrim(v_po.name), v_po.slug, v_po.description, v_po.rating);
    END IF;
  END LOOP;
END $$;

-- ========== 3. JADWAL BUS (28 RUTE) ==========
-- id tetap 00000000-0000-0000-0000-000000000501 ... 0528
-- image_url sengaja NULL (foto dari lib/bus-companies.ts) dan TIDAK ikut
-- di-update saat re-run agar foto yang diunggah admin tidak hilang.

INSERT INTO public.buses (
  id, name, class, origin, destination,
  departure_time, arrival_time, price, total_seats,
  image_url, company_id, facilities, is_active
)
SELECT
  v.id,
  v.name,
  v.class,
  v.origin,
  v.destination,
  v.departure::time,
  v.arrival::time,
  v.price::integer,
  v.seats::integer,
  NULL::text,
  c.id,
  v.facilities::text[],
  true
FROM (VALUES
  -- Sinar Jaya
  ('00000000-0000-0000-0000-000000000501'::uuid, 'Sinar Jaya Eksekutif', 'Eksekutif', 'Jakarta', 'Yogyakarta', '07:00', '14:30', 350000, 40, 'sinar-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000502'::uuid, 'Sinar Jaya Bisnis', 'Bisnis', 'Jakarta', 'Semarang', '08:30', '14:00', 250000, 43, 'sinar-jaya', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000503'::uuid, 'Sinar Jaya Ekonomi', 'Ekonomi', 'Jakarta', 'Bandung', '06:00', '09:15', 110000, 52, 'sinar-jaya', ARRAY['AC','Air Mineral','Reclining Seat','Bantal']::text[]),
  ('00000000-0000-0000-0000-000000000504'::uuid, 'Sinar Jaya Sleeper', 'Sleeper', 'Jakarta', 'Surabaya', '20:00', '06:30', 550000, 28, 'sinar-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','Kasur']::text[]),
  -- Rosalia Indah
  ('00000000-0000-0000-0000-000000000505'::uuid, 'Rosalia Indah Super Executive', 'Super Executive', 'Jakarta', 'Surabaya', '21:00', '07:00', 600000, 30, 'rosalia-indah', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000506'::uuid, 'Rosalia Indah Sleeper', 'Sleeper', 'Jakarta', 'Yogyakarta', '20:30', '05:30', 500000, 26, 'rosalia-indah', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Kasur']::text[]),
  ('00000000-0000-0000-0000-000000000507'::uuid, 'Rosalia Indah Eksekutif', 'Eksekutif', 'Jakarta', 'Malang', '19:30', '06:30', 550000, 36, 'rosalia-indah', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000508'::uuid, 'Rosalia Indah Bisnis', 'Bisnis', 'Jakarta', 'Bandung', '09:00', '12:00', 150000, 43, 'rosalia-indah', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  -- Harapan Jaya (PO Jawa Timur)
  ('00000000-0000-0000-0000-000000000509'::uuid, 'Harapan Jaya Eksekutif', 'Eksekutif', 'Surabaya', 'Yogyakarta', '21:00', '03:30', 330000, 36, 'harapan-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000510'::uuid, 'Harapan Jaya Bisnis', 'Bisnis', 'Surabaya', 'Malang', '17:00', '19:30', 150000, 43, 'harapan-jaya', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000511'::uuid, 'Harapan Jaya Eksekutif', 'Eksekutif', 'Surabaya', 'Semarang', '20:00', '02:30', 300000, 36, 'harapan-jaya', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000512'::uuid, 'Harapan Jaya Ekonomi', 'Ekonomi', 'Surabaya', 'Malang', '06:30', '09:00', 120000, 50, 'harapan-jaya', ARRAY['AC','Air Mineral','Reclining Seat','Bantal']::text[]),
  -- Haryanto (PO Jawa Timur)
  ('00000000-0000-0000-0000-000000000513'::uuid, 'Haryanto Eksekutif', 'Eksekutif', 'Jakarta', 'Surabaya', '19:00', '05:30', 500000, 36, 'haryanto', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000514'::uuid, 'Haryanto Bisnis', 'Bisnis', 'Jakarta', 'Semarang', '20:00', '02:30', 260000, 43, 'haryanto', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000515'::uuid, 'Haryanto Eksekutif', 'Eksekutif', 'Jakarta', 'Yogyakarta', '19:30', '03:00', 330000, 36, 'haryanto', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000516'::uuid, 'Haryanto Ekonomi', 'Ekonomi', 'Surabaya', 'Malang', '08:00', '11:00', 120000, 50, 'haryanto', ARRAY['AC','Air Mineral','Reclining Seat','Bantal']::text[]),
  -- Gunung Harta (PO Jawa Timur)
  ('00000000-0000-0000-0000-000000000517'::uuid, 'Gunung Harta Eksekutif', 'Eksekutif', 'Malang', 'Jakarta', '18:00', '06:00', 500000, 36, 'gunung-harta', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000518'::uuid, 'Gunung Harta Bisnis', 'Bisnis', 'Malang', 'Yogyakarta', '20:00', '03:00', 300000, 40, 'gunung-harta', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[]),
  ('00000000-0000-0000-0000-000000000519'::uuid, 'Gunung Harta Super Executive', 'Super Executive', 'Surabaya', 'Jakarta', '20:00', '07:00', 650000, 30, 'gunung-harta', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000520'::uuid, 'Gunung Harta Eksekutif', 'Eksekutif', 'Malang', 'Denpasar', '22:00', '09:00', 450000, 36, 'gunung-harta', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  -- Pahala Kencana
  ('00000000-0000-0000-0000-000000000521'::uuid, 'Pahala Kencana Sleeper', 'Sleeper', 'Jakarta', 'Denpasar', '07:00', '08:00', 900000, 24, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','Kasur']::text[]),
  ('00000000-0000-0000-0000-000000000522'::uuid, 'Pahala Kencana Super Executive', 'Super Executive', 'Jakarta', 'Yogyakarta', '20:00', '04:00', 480000, 30, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000523'::uuid, 'Pahala Kencana Eksekutif', 'Eksekutif', 'Jakarta', 'Semarang', '21:00', '03:00', 300000, 36, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000524'::uuid, 'Pahala Kencana Eksekutif', 'Eksekutif', 'Jakarta', 'Solo', '20:30', '04:00', 400000, 36, 'pahala-kencana', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  -- Lorena
  ('00000000-0000-0000-0000-000000000525'::uuid, 'Lorena Eksekutif', 'Eksekutif', 'Jakarta', 'Yogyakarta', '07:00', '14:30', 380000, 36, 'lorena', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000526'::uuid, 'Lorena Sleeper', 'Sleeper', 'Jakarta', 'Surabaya', '20:00', '06:00', 650000, 26, 'lorena', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Toilet','TV','Kasur']::text[]),
  ('00000000-0000-0000-0000-000000000527'::uuid, 'Lorena Eksekutif', 'Eksekutif', 'Jakarta', 'Denpasar', '08:00', '09:00', 850000, 36, 'lorena', ARRAY['AC','WiFi','Snack','Air Mineral','Charging','Bantal','Selimut','Reclining Seat']::text[]),
  ('00000000-0000-0000-0000-000000000528'::uuid, 'Lorena Bisnis', 'Bisnis', 'Jakarta', 'Semarang', '19:30', '01:30', 250000, 43, 'lorena', ARRAY['AC','TV','Air Mineral','Snack','Charging','Selimut']::text[])
) AS v(id, name, class, origin, destination, departure, arrival, price, seats, po_slug, facilities)
JOIN public.bus_companies c ON c.slug = v.po_slug
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  class = EXCLUDED.class,
  origin = EXCLUDED.origin,
  destination = EXCLUDED.destination,
  departure_time = EXCLUDED.departure_time,
  arrival_time = EXCLUDED.arrival_time,
  price = EXCLUDED.price,
  total_seats = EXCLUDED.total_seats,
  company_id = EXCLUDED.company_id,
  facilities = EXCLUDED.facilities,
  is_active = true;


-- ========== BAGIAN 9/9 : TITIK JEMPUT TOUR & INDEX PERFORMA (0009_pickup_and_perf.sql) ==========
-- Isi identik dengan supabase/migrations/0009_pickup_and_perf.sql ? jalankan SETELAH BAGIAN 8/8.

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

-- ========== BAGIAN 10/10 : PESAN CS UNTUK ADMIN (0010_cs_admin.sql) ==========
-- Isi identik dengan supabase/migrations/0010_cs_admin.sql ? jalankan SETELAH BAGIAN 9/9.
-- ============================================================
-- Migrasi 0010 — Pesan CS untuk Dashboard Admin (Akbar Wisata)
-- Jalankan SETELAH 0009_pickup_and_perf.sql. Idempoten (aman
-- dijalankan berulang). Jangan mengubah migrasi lama.
--
-- Isi:
--   1. Kolom tambahan pada cs_messages (status, balasan admin,
--      subjek, telepon)
--   2. RLS: anon/authenticated hanya INSERT; user login boleh
--      SELECT pesannya sendiri; SELECT/UPDATE/DELETE lain hanya
--      is_admin()
--   3. GRANT yang sesuai (tabel memang dibuat tanpa auto-expose)
--
-- Catatan GRANT: migrasi 0002 hanya memberi GRANT INSERT, sehingga
-- SELECT oleh admin maupun pengirim pesan selalu ditolak PostgREST
-- (42501 permission denied) — itulah sebabnya pesan CS tidak pernah
-- muncul. Migrasi ini melengkapinya.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Kolom tambahan
-- ------------------------------------------------------------
ALTER TABLE public.cs_messages
  ADD COLUMN IF NOT EXISTS subject text;

ALTER TABLE public.cs_messages
  ADD COLUMN IF NOT EXISTS phone text;

ALTER TABLE public.cs_messages
  ADD COLUMN IF NOT EXISTS admin_reply text;

ALTER TABLE public.cs_messages
  ADD COLUMN IF NOT EXISTS replied_at timestamptz;

ALTER TABLE public.cs_messages
  ADD COLUMN IF NOT EXISTS replied_by uuid
  REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.cs_messages
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'baru';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cs_messages_status_check'
  ) THEN
    ALTER TABLE public.cs_messages
      ADD CONSTRAINT cs_messages_status_check
      CHECK (status IN ('baru', 'dibaca', 'dibalas', 'selesai'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cs_messages_status_created
  ON public.cs_messages (status, created_at);

-- ------------------------------------------------------------
-- 2. RLS (drop + buat ulang, idempoten)
-- ------------------------------------------------------------
-- INSERT: tamu (anon) & user login; user login wajib memakai
-- user_id miliknya sendiri (atau NULL bila profilnya belum ada).
DROP POLICY IF EXISTS "CS messages insertable" ON public.cs_messages;
CREATE POLICY "CS messages insertable" ON public.cs_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

-- SELECT: admin (is_admin()) semua baris; user login hanya barisnya.
DROP POLICY IF EXISTS "CS messages viewable by owner or admin" ON public.cs_messages;
CREATE POLICY "CS messages viewable by owner or admin" ON public.cs_messages
  FOR SELECT TO authenticated
  USING (public.is_admin() OR auth.uid() = user_id);

-- UPDATE: hanya admin (status + balasan).
DROP POLICY IF EXISTS "CS messages updatable by admin" ON public.cs_messages;
CREATE POLICY "CS messages updatable by admin" ON public.cs_messages
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- DELETE: hanya admin.
DROP POLICY IF EXISTS "CS messages deletable by admin" ON public.cs_messages;
CREATE POLICY "CS messages deletable by admin" ON public.cs_messages
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------
-- 3. GRANT
-- ------------------------------------------------------------
-- Kirim pesan: tamu & user login.
GRANT INSERT ON TABLE public.cs_messages TO anon, authenticated;

-- Baca milik sendiri + kelola sebagai admin (RLS yang membatasi),
-- balas & hapus hanya lolos untuk is_admin() berkat policy di atas.
GRANT SELECT, UPDATE, DELETE ON TABLE public.cs_messages
  TO authenticated;

-- ============================================================
-- BAGIAN 11/14 : 0011_fulfillment_vouchers.sql
-- Isi identik dengan supabase/migrations/0011_fulfillment_vouchers.sql - jalankan SETELAH bagian sebelumnya.
-- ============================================================
-- ============================================================
-- 0011_fulfillment_vouchers.sql
-- A. Status pemenuhan pesanan (fulfillment) untuk bus & hotel
-- B. Tabel booking_vouchers + bucket storage PRIVAT "vouchers"
-- C. Trigger guard kolom fulfillment (hanya admin/service role)
-- ============================================================

-- ------------------------------------------------------------
-- A1. Kolom pemenuhan pada bookings
-- ------------------------------------------------------------
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS fulfillment_status text
  NOT NULL DEFAULT 'menunggu_konfirmasi';

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_fulfillment_status_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_fulfillment_status_check
  CHECK (fulfillment_status IN (
    'menunggu_konfirmasi', 'terkonfirmasi', 'gagal', 'dibatalkan', 'selesai'
  ));

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS partner_name text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS partner_booking_code text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS admin_notes text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS confirmed_by uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'bookings_confirmed_by_fkey'
      AND conrelid = 'public.bookings'::regclass
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_confirmed_by_fkey
      FOREIGN KEY (confirmed_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Persetujuan S&K saat checkout (diisi server lewat create_booking_secure)
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS terms_accepted boolean
  NOT NULL DEFAULT false;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_bookings_fulfillment
  ON public.bookings (fulfillment_status, payment_status);

-- ------------------------------------------------------------
-- A2. Trigger guard: user non-admin tidak boleh mengubah kolom
--     pemenuhan/partner/catatan/persetujuan lewat client.
--     Service role (auth.uid() NULL) & admin lolos.
--     Karve-out: pemilik membatalkan pesanan pending miliknya
--     (cancel_own_booking / cancel_booking_request).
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
-- B1. Tabel booking_vouchers
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  voucher_code text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_vouchers_booking_id
  ON public.booking_vouchers (booking_id);

ALTER TABLE public.booking_vouchers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vouchers viewable by owner" ON public.booking_vouchers;
CREATE POLICY "Vouchers viewable by owner" ON public.booking_vouchers
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_vouchers.booking_id AND b.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Vouchers readable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers readable by admin" ON public.booking_vouchers
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Vouchers insertable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers insertable by admin" ON public.booking_vouchers
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Vouchers updatable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers updatable by admin" ON public.booking_vouchers
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Vouchers deletable by admin" ON public.booking_vouchers;
CREATE POLICY "Vouchers deletable by admin" ON public.booking_vouchers
  FOR DELETE TO authenticated
  USING (public.is_admin());

GRANT SELECT ON TABLE public.booking_vouchers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.booking_vouchers
  TO authenticated;

-- ------------------------------------------------------------
-- B2. Bucket storage PRIVAT "vouchers"
--     Unduh pelanggan HANYA lewat signed URL pendek dari server.
--     Tidak ada policy SELECT untuk user biasa.
-- ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
VALUES ('vouchers', 'vouchers', false,
        ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[], 5242880)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  allowed_mime_types = EXCLUDED.allowed_mime_types,
  file_size_limit = EXCLUDED.file_size_limit;

DROP POLICY IF EXISTS "Admins can upload vouchers" ON storage.objects;
CREATE POLICY "Admins can upload vouchers" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vouchers' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update vouchers" ON storage.objects;
CREATE POLICY "Admins can update vouchers" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'vouchers' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete vouchers" ON storage.objects;
CREATE POLICY "Admins can delete vouchers" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'vouchers' AND public.is_admin());

-- ============================================================
-- BAGIAN 12/14 : 0012_email_logs.sql
-- Isi identik dengan supabase/migrations/0012_email_logs.sql - jalankan SETELAH bagian sebelumnya.
-- ============================================================
-- ============================================================
-- 0012_email_logs.sql
-- Riwayat pengiriman email otomatis (dari server / service role)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES public.bookings(id) ON DELETE CASCADE,
  template text NOT NULL,
  to_email text NOT NULL,
  status text NOT NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_logs DROP CONSTRAINT IF EXISTS email_logs_template_check;
ALTER TABLE public.email_logs
  ADD CONSTRAINT email_logs_template_check
  CHECK (template IN (
    'pembayaran_diterima', 'pesanan_terkonfirmasi', 'pesanan_gagal', 'pesanan_dibatalkan'
  ));

ALTER TABLE public.email_logs DROP CONSTRAINT IF EXISTS email_logs_status_check;
ALTER TABLE public.email_logs
  ADD CONSTRAINT email_logs_status_check
  CHECK (status IN ('sent', 'failed', 'skipped'));

CREATE INDEX IF NOT EXISTS idx_email_logs_booking_id
  ON public.email_logs (booking_id, created_at DESC);

ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Email logs readable by admin" ON public.email_logs;
CREATE POLICY "Email logs readable by admin" ON public.email_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Tulis hanya dari server (service role BYPASSRLS); tidak ada grant INSERT ke user.
GRANT SELECT ON TABLE public.email_logs TO authenticated;

-- ============================================================
-- BAGIAN 13/14 : 0013_inventory.sql
-- Isi identik dengan supabase/migrations/0013_inventory.sql - jalankan SETELAH bagian sebelumnya.
-- ============================================================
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

-- ============================================================
-- BAGIAN 14/14 : 0014_refunds.sql
-- Isi identik dengan supabase/migrations/0014_refunds.sql - jalankan SETELAH bagian sebelumnya.
-- ============================================================
-- ============================================================
-- 0014_refunds.sql
-- A. Kolom refund pada bookings
-- B. RPC cancel_booking_request — pembatalan berbayar oleh pelanggan
--    (hanya sebelum konfirmasi mitra; melepas stok + tandai refund)
-- ============================================================

-- ------------------------------------------------------------
-- A. Kolom refund
-- ------------------------------------------------------------
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS refund_status text;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_refund_status_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_refund_status_check
  CHECK (refund_status IS NULL OR refund_status IN (
    'diajukan', 'diproses', 'selesai', 'manual'
  ));

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS refund_reason text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS refund_notes text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS refund_account text;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS refunded_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_bookings_refund_status
  ON public.bookings (refund_status)
  WHERE refund_status IS NOT NULL;

-- ------------------------------------------------------------
-- B. cancel_booking_request — pelanggan mengajukan pembatalan
--    pesanan berbayar yang BELUM terkonfirmasi mitra.
--    - refund_status = 'diajukan' (antrean admin)
--    - fulfillment & status = 'dibatalkan'
--    - stok dikembalikan (idempoten)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_booking_request(
  p_booking_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Anda harus masuk terlebih dahulu.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;
  IF v_booking.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Anda tidak berhak membatalkan pesanan ini.';
  END IF;
  IF v_booking.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Hanya pesanan berbayar yang bisa diajukan dibatalkan di sini.';
  END IF;
  IF v_booking.status <> 'pending' OR v_booking.fulfillment_status <> 'menunggu_konfirmasi' THEN
    RAISE EXCEPTION 'Pesanan sudah diproses mitra dan tidak bisa dibatalkan sendiri. Hubungi CS.';
  END IF;

  UPDATE public.bookings
  SET status = 'dibatalkan',
      fulfillment_status = 'dibatalkan',
      refund_status = 'diajukan',
      refund_reason = NULLIF(btrim(COALESCE(p_reason, '')), '')
  WHERE id = p_booking_id;

  PERFORM public.release_booking_inventory(p_booking_id);

  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_booking_request(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_booking_request(uuid, text) TO authenticated;

-- ============================================================
-- 0015 - TERMINAL NAIK/TURUN BUS (salinan migrasi 0015)
-- ============================================================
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


-- ========== BAGIAN TERAKHIR : PERFORMA INDEX + RLS (0016_perf_indexes_and_rls.sql) ==========
-- ============================================================
-- Migrasi 0016 â€” PERFORMA: INDEX + RLS EVALUASI SEKALI (Akbar Wisata)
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
-- 2. RLS â€” PROFILES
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
-- 3. RLS â€” BOOKINGS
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
-- 4. RLS â€” CS MESSAGES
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
-- 5. RLS â€” KATALOG PUBLIK (tulis hanya admin)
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
-- 6. RLS â€” REVIEWS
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
-- 7. RLS â€” LOG, PEMBAYARAN, VOUCHER, EMAIL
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
-- 8. RLS â€” INVENTORY & TERMINAL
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
-- 9. RLS â€” STORAGE OBJECTS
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


-- ========== BAGIAN TERAKHIR: 0017_terms_and_legal.sql ==========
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


-- ========== BAGIAN TERAKHIR: 0018_roles_admin_only.sql ==========
-- ============================================================
-- 0018_roles_admin_only.sql (Akbar Wisata)
-- Jalankan SETELAH 0017_terms_and_legal.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. Konversi data lama: superadmin -> admin
--   2. Constraint profiles.role hanya ('user','admin')
--   3. is_admin(), trigger pelindung role, dan admin_set_role disesuaikan
--
-- Migrasi lama (0001-0017) TIDAK diubah.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Data lama: tidak ada lagi superadmin
-- ------------------------------------------------------------
UPDATE public.profiles
SET role = 'admin', updated_at = now()
WHERE role = 'superadmin';

-- ------------------------------------------------------------
-- 2. Constraint role
-- ------------------------------------------------------------
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'admin'));

-- ------------------------------------------------------------
-- 3a. is_admin() — hanya 'admin'
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 3b. Trigger pelindung perubahan role (dipertahankan, tanpa superadmin)
-- ------------------------------------------------------------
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

-- ------------------------------------------------------------
-- 3c. admin_set_role — hanya user/admin + cegah self-demotion
-- ------------------------------------------------------------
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
  IF p_role NOT IN ('user', 'admin') THEN
    RAISE EXCEPTION 'Role tidak dikenal.';
  END IF;
  IF p_user_id = v_caller AND p_role = 'user' THEN
    SELECT count(*) INTO v_admin_count
    FROM public.profiles
    WHERE role = 'admin' AND id <> v_caller;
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

-- ============================================================
-- SELESAI 0018
-- ============================================================

-- ========== BAGIAN TERAKHIR: 0019_tour_pickup_times.sql ==========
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

-- ========== BAGIAN TERAKHIR: 0020_phone_otp_verification.sql ==========
-- ============================================================
-- 0020_phone_otp_verification.sql (Akbar Wisata)
-- Jalankan SETELAH 0019_tour_pickup_times.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. profiles.phone_verified_at + partial unique index untuk nomor terverifikasi.
--   2. Tabel phone_otps (hash OTP saja, bukan OTP polos) + RLS tanpa policy
--      untuk anon/authenticated (hanya service role di server yang mengakses).
--   3. Trigger pelindung: user tidak bisa mengubah phone_verified_at sendiri;
--      mengubah phone otomatis mengosongkan phone_verified_at.
--   4. create_booking_secure (signature TIDAK berubah): menolak pesanan bila
--      phone_verified_at IS NULL. Semua validasi lain dipertahankan.
--
-- Migrasi lama (0001-0019) TIDAK diubah.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Kolom status verifikasi pada profiles
-- ------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

COMMENT ON COLUMN public.profiles.phone_verified_at IS
  'Waktu nomor telepon (profiles.phone, E.164) berhasil diverifikasi lewat OTP. Kosong = belum terverifikasi.';

-- Satu nomor yang sudah terverifikasi hanya boleh dipakai satu akun.
-- Partial index aman terhadap data lama yang belum terverifikasi.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_verified_unique
  ON public.profiles (phone)
  WHERE phone_verified_at IS NOT NULL AND phone IS NOT NULL;

-- ------------------------------------------------------------
-- 2. Tabel OTP (server-only)
--    ip_hash disimpan ter-hash, bukan IP mentah, untuk rate limit per IP.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.phone_otps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  consumed_at timestamptz,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_phone_otps_user_created
  ON public.phone_otps (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_phone_otps_phone_created
  ON public.phone_otps (phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_phone_otps_active
  ON public.phone_otps (user_id, expires_at DESC)
  WHERE consumed_at IS NULL;

-- RLS aktif, TANPA policy untuk anon/authenticated. Service role
-- (BYPASSRLS) satu-satunya yang bisa membaca/menulis lewat server.
ALTER TABLE public.phone_otps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.phone_otps FROM anon, authenticated;

-- ------------------------------------------------------------
-- 3. Trigger pelindung verifikasi telepon pada profiles
--    - User biasa tidak boleh mengubah phone_verified_at.
--    - Admin/service role boleh (auth.uid() NULL untuk service role).
--    - Ganti phone otomatis mengosongkan phone_verified_at.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_phone_verification_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.phone_verified_at IS DISTINCT FROM OLD.phone_verified_at
     AND auth.uid() IS NOT NULL
     AND NOT public.is_admin()
  THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin mengubah status verifikasi telepon.';
  END IF;

  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    NEW.phone_verified_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_profile_phone_verification_guard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_profile_phone_verification_guard() TO postgres, service_role;

DROP TRIGGER IF EXISTS trg_profiles_phone_verification_guard ON public.profiles;
CREATE TRIGGER trg_profiles_phone_verification_guard
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_phone_verification_guard();

-- ------------------------------------------------------------
-- 4. create_booking_secure (signature TIDAK berubah)
--    Isi mengikuti 0019 + pengecekan phone_verified_at.
--    Stok, diskon, pickup, jam jemput, terminal, dan S&K tidak diubah.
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
  -- Verifikasi nomor telepon wajib untuk semua jenis pemesanan.
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_user_id AND phone_verified_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Verifikasi nomor telepon terlebih dahulu';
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

-- ============================================================
-- SELESAI 0020
-- ============================================================

-- ============================================================
-- BAGIAN TERAKHIR : RINGKASAN PENDAPATAN ADMIN (0021)
-- Isi identik dengan supabase/migrations/0021_admin_revenue_summary.sql
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_bookings_revenue_lookup
  ON public.bookings
  (payment_status, status, coalesce(paid_at, created_at));

CREATE OR REPLACE FUNCTION public.admin_revenue_summary(p_months integer DEFAULT 6)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- Batasi 1..24 bulan agar permintaan yang salah tidak membebani database.
  v_months integer := least(greatest(coalesce(p_months, 6), 1), 24);
  v_tz constant text := 'Asia/Jakarta';
  v_today_local timestamp := now() AT TIME ZONE v_tz;
  v_month_start timestamp := date_trunc('month', v_today_local);
  v_start timestamptz := v_month_start AT TIME ZONE v_tz;
  v_result jsonb;
BEGIN
  -- Penjaga akses: hanya pengguna terautentikasi dengan role admin.
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.'
      USING ERRCODE = '42501';
  END IF;

  WITH eligible AS (
    SELECT
      b.type,
      to_char(
        (coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz),
        'YYYY-MM'
      ) AS month_key,
      coalesce(b.paid_at, b.created_at) AS paid_on,
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount
    FROM public.bookings b
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.refund_status, '') <> 'selesai'
      -- Ambil periode berjalan + periode sebelumnya sepanjang periode berjalan.
      AND coalesce(b.paid_at, b.created_at)
          >= v_start - make_interval(months => 2 * v_months)
  ),
  month_keys AS (
    SELECT
      to_char(v_month_start - make_interval(months => g.i), 'YYYY-MM') AS month_key,
      g.i AS idx
    FROM generate_series(v_months - 1, 0, -1) AS g(i)
  ),
  all_time AS (
    SELECT
      coalesce(sum(amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM (
      SELECT
        CASE
          WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
          ELSE b.total_price
        END AS amount
      FROM public.bookings b
      WHERE b.payment_status = 'paid'
        AND b.status <> 'dibatalkan'
        AND coalesce(b.refund_status, '') <> 'selesai'
    ) paid
  ),
  monthly AS (
    SELECT
      m.month_key,
      m.idx,
      coalesce(sum(e.amount) FILTER (WHERE e.type = 'bus'), 0)::bigint AS bus,
      coalesce(sum(e.amount) FILTER (WHERE e.type = 'hotel'), 0)::bigint AS hotel,
      coalesce(sum(e.amount) FILTER (WHERE e.type = 'tour'), 0)::bigint AS tour,
      coalesce(sum(e.amount), 0)::bigint AS total,
      count(e.paid_on)::bigint AS orders
    FROM month_keys m
    LEFT JOIN eligible e
      ON e.month_key = m.month_key
     AND e.paid_on >= v_start
    GROUP BY m.month_key, m.idx
  )
  SELECT jsonb_build_object(
    'total', (SELECT coalesce(sum(amount), 0)::bigint
              FROM eligible WHERE paid_on >= v_start),
    'orders', (SELECT count(*)::bigint
              FROM eligible WHERE paid_on >= v_start),
    'previous_total', (SELECT coalesce(sum(amount), 0)::bigint
              FROM eligible WHERE paid_on < v_start),
    'previous_orders', (SELECT count(*)::bigint
              FROM eligible WHERE paid_on < v_start),
    'all_time_total', (SELECT total FROM all_time),
    'all_time_orders', (SELECT orders FROM all_time),
    'months', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'month', month_key,
          'bus', bus,
          'hotel', hotel,
          'tour', tour,
          'total', total,
          'orders', orders
        )
        ORDER BY idx DESC
      )
      FROM monthly
    )
  )
  INTO v_result;

  RETURN coalesce(
    v_result,
    jsonb_build_object(
      'total', 0,
      'orders', 0,
      'previous_total', 0,
      'previous_orders', 0,
      'all_time_total', 0,
      'all_time_orders', 0,
      'months', '[]'::jsonb
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revenue_summary(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_revenue_summary(integer) TO authenticated;

-- ============================================================
-- SELESAI 0021
-- ============================================================
-- ============================================================
-- BAGIAN TERAKHIR : LAPORAN PENDAPATAN ADMIN (0022)
-- Isi identik dengan supabase/migrations/0022_admin_revenue_report.sql
-- ============================================================
-- ============================================================
-- Migrasi 0022 — LAPORAN PENDAPATAN ADMIN (Akbar Wisata)
-- Jalankan SETELAH 0021_admin_revenue_summary.sql. Idempoten.
--
-- Isi:
--   1. public.admin_revenue_report(p_from, p_to, p_type)
--      Agregasi lengkap di database: ringkasan + perbandingan periode
--      sebelumnya, per bulan, per hari (periode pendek), per jenis,
--      layanan terlaris, promo terpakai, dan metode pembayaran.
--   2. public.admin_revenue_transactions(p_from, p_to, p_type,
--         p_limit, p_offset, p_search)
--      Daftar transaksi terbayar dengan pagination & pencarian, plus
--      jumlah total hasil. Dipakai tabel & ekspor CSV di server.
--   3. Kedua fungsi: SECURITY DEFINER, SET search_path = public,
--      menolak non-admin, GRANT EXECUTE HANYA untuk authenticated.
--
-- Definisi (selaras dengan 0021):
--   payment_status = 'paid', status <> 'dibatalkan'
--   nominal  = final_price bila > 0, sebaliknya total_price
--   tanggal  = paid_at bila ada, sebaliknya created_at (Asia/Jakarta)
--   refund_status = 'selesai' dihitung sebagai refund dan dikurangkan
--     pada pendapatan bersih (pendapatan kotor tetap menghitung semua
--     pesanan lunas agar cocok dengan jumlah transaksi paid).
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_revenue_report(
  p_from date,
  p_to date,
  p_type text DEFAULT 'all'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz constant text := 'Asia/Jakarta';
  v_from timestamptz := p_from::timestamp AT TIME ZONE v_tz;
  v_to timestamptz := (p_to + 1)::timestamp AT TIME ZONE v_tz;
  v_prev_from timestamptz := v_from - (v_to - v_from);
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
    RAISE EXCEPTION 'Rentang tanggal tidak valid.' USING ERRCODE = '22023';
  END IF;
  IF (p_to - p_from) > 1095 THEN
    RAISE EXCEPTION 'Rentang tanggal maksimal 3 tahun.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_type, 'all') NOT IN ('all', 'bus', 'hotel', 'tour') THEN
    RAISE EXCEPTION 'Jenis pesanan tidak dikenal.' USING ERRCODE = '22023';
  END IF;

  WITH paid AS (
    SELECT
      b.type::text AS type,
      coalesce(b.item_name, '-') AS item_name,
      b.discount_id,
      b.payment_method,
      coalesce(b.paid_at, b.created_at) AS paid_on,
      to_char((coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz), 'YYYY-MM') AS month_key,
      (coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz)::date AS local_date,
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount,
      coalesce(b.discount_amount, 0) AS discount,
      coalesce(b.refund_status, '') AS refund_status
    FROM public.bookings b
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.paid_at, b.created_at) >= v_from
      AND coalesce(b.paid_at, b.created_at) < v_to
      AND (p_type = 'all' OR b.type::text = p_type)
  ),
  prev AS (
    SELECT
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount,
      coalesce(b.discount_amount, 0) AS discount,
      coalesce(b.refund_status, '') AS refund_status
    FROM public.bookings b
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.paid_at, b.created_at) >= v_prev_from
      AND coalesce(b.paid_at, b.created_at) < v_from
      AND (p_type = 'all' OR b.type::text = p_type)
  ),
  summary AS (
    SELECT
      coalesce(sum(amount), 0)::bigint AS total,
      count(*)::bigint AS orders,
      coalesce(sum(discount), 0)::bigint AS discount,
      coalesce(sum(amount) FILTER (WHERE refund_status = 'selesai'), 0)::bigint AS refund
    FROM paid
  ),
  prev_summary AS (
    SELECT
      coalesce(sum(amount), 0)::bigint AS total,
      count(*)::bigint AS orders,
      coalesce(sum(discount), 0)::bigint AS discount,
      coalesce(sum(amount) FILTER (WHERE refund_status = 'selesai'), 0)::bigint AS refund
    FROM prev
  ),
  month_keys AS (
    SELECT to_char(g.d, 'YYYY-MM') AS month_key
    FROM generate_series(
      date_trunc('month', p_from::timestamp),
      date_trunc('month', p_to::timestamp),
      '1 month'::interval
    ) AS g(d)
  ),
  monthly AS (
    SELECT
      m.month_key,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'bus'), 0)::bigint AS bus,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'hotel'), 0)::bigint AS hotel,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'tour'), 0)::bigint AS tour,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(p.paid_on)::bigint AS orders,
      coalesce(sum(p.discount), 0)::bigint AS discount,
      coalesce(sum(p.amount) FILTER (WHERE p.refund_status = 'selesai'), 0)::bigint AS refund
    FROM month_keys m
    LEFT JOIN paid p ON p.month_key = m.month_key
    GROUP BY m.month_key
  ),
  daily AS (
    SELECT
      to_char(g.d, 'YYYY-MM-DD') AS date_key,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'bus'), 0)::bigint AS bus,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'hotel'), 0)::bigint AS hotel,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'tour'), 0)::bigint AS tour,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(p.paid_on)::bigint AS orders
    FROM generate_series(p_from, p_to, '1 day'::interval) AS g(d)
    LEFT JOIN paid p ON p.local_date = g.d::date
    WHERE (p_to - p_from) <= 45
    GROUP BY g.d
  ),
  per_type AS (
    SELECT
      p.type,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders,
      coalesce(sum(p.discount), 0)::bigint AS discount,
      coalesce(sum(p.amount) FILTER (WHERE p.refund_status = 'selesai'), 0)::bigint AS refund
    FROM paid p
    GROUP BY p.type
  ),
  top_services AS (
    SELECT
      p.type,
      p.item_name AS name,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM paid p
    GROUP BY p.type, p.item_name
    ORDER BY total DESC, orders DESC
    LIMIT 5
  ),
  top_promos AS (
    SELECT
      coalesce(d.code, '-') AS code,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM paid p
    LEFT JOIN public.discounts d ON d.id = p.discount_id
    WHERE p.discount_id IS NOT NULL
    GROUP BY coalesce(d.code, '-')
    ORDER BY orders DESC, total DESC
    LIMIT 5
  ),
  payment_methods AS (
    SELECT
      coalesce(p.payment_method, 'lainnya') AS method,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM paid p
    GROUP BY coalesce(p.payment_method, 'lainnya')
    ORDER BY total DESC
  )
  SELECT jsonb_build_object(
    'summary', jsonb_build_object(
      'total', s.total,
      'orders', s.orders,
      'avg_order', coalesce(round(s.total::numeric / nullif(s.orders, 0), 0), 0)::bigint,
      'discount_total', s.discount,
      'refund_total', s.refund,
      'net', s.total - s.refund,
      'previous_total', ps.total,
      'previous_orders', ps.orders,
      'previous_avg_order', coalesce(round(ps.total::numeric / nullif(ps.orders, 0), 0), 0)::bigint,
      'previous_discount_total', ps.discount,
      'previous_refund_total', ps.refund,
      'previous_net', ps.total - ps.refund
    ),
    'months', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'month', month_key,
        'bus', bus, 'hotel', hotel, 'tour', tour,
        'total', total, 'orders', orders,
        'discount', discount, 'refund', refund,
        'net', total - refund
      ) ORDER BY month_key)
      FROM monthly
    ), '[]'::jsonb),
    'daily', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'date', date_key,
        'bus', bus, 'hotel', hotel, 'tour', tour,
        'total', total, 'orders', orders
      ) ORDER BY date_key)
      FROM daily
    ), '[]'::jsonb),
    'types', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'type', type, 'total', total, 'orders', orders,
        'discount', discount, 'refund', refund, 'net', total - refund
      ) ORDER BY total DESC)
      FROM per_type
    ), '[]'::jsonb),
    'top_services', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'type', type, 'name', name, 'total', total, 'orders', orders
      ) ORDER BY total DESC, orders DESC)
      FROM top_services
    ), '[]'::jsonb),
    'top_promos', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'code', code, 'total', total, 'orders', orders
      ) ORDER BY orders DESC, total DESC)
      FROM top_promos
    ), '[]'::jsonb),
    'payment_methods', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'method', method, 'total', total, 'orders', orders
      ) ORDER BY total DESC)
      FROM payment_methods
    ), '[]'::jsonb)
  )
  INTO v_result
  FROM summary s CROSS JOIN prev_summary ps;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revenue_report(date, date, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_revenue_report(date, date, text) TO authenticated;

-- ------------------------------------------------------------
-- 2. TRANSAKSI TERBAYAR (pagination + pencarian)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_revenue_transactions(
  p_from date,
  p_to date,
  p_type text DEFAULT 'all',
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_search text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz constant text := 'Asia/Jakarta';
  v_from timestamptz := p_from::timestamp AT TIME ZONE v_tz;
  v_to timestamptz := (p_to + 1)::timestamp AT TIME ZONE v_tz;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 5000);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_needle text := lower(btrim(coalesce(p_search, '')));
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
    RAISE EXCEPTION 'Rentang tanggal tidak valid.' USING ERRCODE = '22023';
  END IF;
  IF (p_to - p_from) > 1095 THEN
    RAISE EXCEPTION 'Rentang tanggal maksimal 3 tahun.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_type, 'all') NOT IN ('all', 'bus', 'hotel', 'tour') THEN
    RAISE EXCEPTION 'Jenis pesanan tidak dikenal.' USING ERRCODE = '22023';
  END IF;

  WITH base AS (
    SELECT
      b.id,
      b.order_id,
      b.type::text AS type,
      coalesce(b.item_name, '-') AS item_name,
      coalesce(pr.full_name, 'Pengguna') AS customer,
      coalesce(pr.phone, '') AS phone,
      b.payment_method,
      coalesce(b.discount_amount, 0) AS discount,
      coalesce(b.refund_status, '') AS refund_status,
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount,
      to_char(
        (coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz),
        'YYYY-MM-DD"T"HH24:MI:SS'
      ) || '+07:00' AS paid_at
    FROM public.bookings b
    LEFT JOIN public.profiles pr ON pr.id = b.user_id
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.paid_at, b.created_at) >= v_from
      AND coalesce(b.paid_at, b.created_at) < v_to
      AND (p_type = 'all' OR b.type::text = p_type)
      AND (
        v_needle = ''
        OR lower(coalesce(b.item_name, '')) LIKE '%' || v_needle || '%'
        OR lower(coalesce(b.order_id, '')) LIKE '%' || v_needle || '%'
        OR lower(coalesce(pr.full_name, '')) LIKE '%' || v_needle || '%'
        OR lower(coalesce(pr.phone, '')) LIKE '%' || v_needle || '%'
      )
  ),
  total_count AS (SELECT count(*)::bigint AS n FROM base),
  page AS (
    SELECT * FROM base ORDER BY paid_at DESC, id DESC LIMIT v_limit OFFSET v_offset
  )
  SELECT jsonb_build_object(
    'total', (SELECT n FROM total_count),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', id,
        'order_id', coalesce(order_id, substring(id::text from 1 for 8)),
        'paid_at', paid_at,
        'customer', customer,
        'type', type,
        'item_name', item_name,
        'amount', amount,
        'discount', discount,
        'payment_method', coalesce(payment_method, '-'),
        'refund_status', refund_status
      ) ORDER BY paid_at DESC)
      FROM page
    ), '[]'::jsonb)
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revenue_transactions(date, date, text, integer, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_revenue_transactions(date, date, text, integer, integer, text) TO authenticated;

-- ============================================================
-- SELESAI 0022
-- ============================================================

-- ============================================================
-- BAGIAN TERAKHIR : HARDENING KEAMANAN (0023)
-- Isi identik dengan supabase/migrations/0023_security_hardening.sql
-- ============================================================
-- ============================================================
-- Migrasi 0023 — HARDENING KEAMANAN (Akbar Wisata)
-- Jalankan SETELAH 0022_admin_revenue_report.sql. Idempoten.
--
-- Isi:
--   1. Tabel security_events (audit keamanan; TANPA rahasia/OTP/token/
--      nomor penuh). Hanya admin yang boleh membaca.
--   2. RPC log_security_event & security_rate_limit (service role saja).
--      Rate limit berbasis database sehingga bekerja di serverless.
--   3. Trigger audit perubahan role & refund selesai.
--   4. Pastikan RLS aktif pada SELURUH tabel public dan grant schema
--      diperketat (anon tidak punya CREATE).
-- ============================================================

CREATE TABLE IF NOT EXISTS public.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info'
    CHECK (severity IN ('info', 'warning', 'critical')),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  target_type text,
  target_id text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_events_created
  ON public.security_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type
  ON public.security_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_rate_limit
  ON public.security_events ((detail ->> 'key_hash'), created_at DESC)
  WHERE event_type = 'rate_limit';

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.security_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.security_events TO authenticated;

DROP POLICY IF EXISTS "Security events readable by admin" ON public.security_events;
CREATE POLICY "Security events readable by admin" ON public.security_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Tidak ada policy INSERT/UPDATE/DELETE untuk authenticated:
-- penulisan hanya lewat service role / fungsi SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type text,
  p_severity text DEFAULT 'info',
  p_actor_id uuid DEFAULT NULL,
  p_target_type text DEFAULT NULL,
  p_target_id text DEFAULT NULL,
  p_detail jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.security_events
    (event_type, severity, actor_id, target_type, target_id, detail)
  VALUES
    (p_event_type,
     CASE WHEN p_severity IN ('info','warning','critical') THEN p_severity ELSE 'info' END,
     p_actor_id, p_target_type, p_target_id, coalesce(p_detail, '{}'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.log_security_event(text, text, uuid, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_security_event(text, text, uuid, text, text, jsonb) TO service_role;

-- Rate limit database-backed. p_key_hash = HMAC(ips+aksi), bukan IP mentah.
CREATE OR REPLACE FUNCTION public.security_rate_limit(
  p_key_hash text,
  p_max integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
  v_now timestamptz := now();
BEGIN
  -- Kunci tidak valid = fail-open agar tidak mengunci pengguna sah.
  IF p_key_hash IS NULL OR length(p_key_hash) <> 64 THEN
    RETURN true;
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.security_events
  WHERE event_type = 'rate_limit'
    AND detail ->> 'key_hash' = p_key_hash
    AND created_at > v_now - make_interval(secs => p_window_seconds);

  IF v_count >= greatest(coalesce(p_max, 1), 1) THEN
    RETURN false;
  END IF;

  INSERT INTO public.security_events (event_type, severity, target_type, detail)
  VALUES (
    'rate_limit', 'info', 'rate_limit',
    jsonb_build_object(
      'key_hash', p_key_hash,
      'window_seconds', p_window_seconds,
      'max', p_max
    )
  );
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.security_rate_limit(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.security_rate_limit(text, integer, integer) TO service_role;

-- Audit perubahan role (A01/A09).
CREATE OR REPLACE FUNCTION public.audit_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    INSERT INTO public.security_events
      (event_type, severity, actor_id, target_type, target_id, detail)
    VALUES (
      'role_change',
      CASE WHEN NEW.role IN ('admin','superadmin') THEN 'warning' ELSE 'critical' END,
      auth.uid(), 'profiles', NEW.id::text,
      jsonb_build_object('from', OLD.role, 'to', NEW.role)
    );
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_profile_role_change ON public.profiles;
CREATE TRIGGER trg_audit_profile_role_change
  AFTER UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.audit_profile_role_change();

-- Audit refund selesai (A08/A09).
CREATE OR REPLACE FUNCTION public.audit_refund_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.refund_status = 'selesai'
     AND OLD.refund_status IS DISTINCT FROM NEW.refund_status THEN
    INSERT INTO public.security_events
      (event_type, severity, actor_id, target_type, target_id, detail)
    VALUES (
      'refund_completed', 'warning', auth.uid(), 'bookings', NEW.id::text,
      jsonb_build_object('payment_status', NEW.payment_status)
    );
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_refund_completed ON public.bookings;
CREATE TRIGGER trg_audit_refund_completed
  AFTER UPDATE OF refund_status ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.audit_refund_completed();

-- Pastikan RLS aktif di semua tabel public (termasuk tabel baru).
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

-- Grant schema minimal.
REVOKE ALL ON SCHEMA public FROM anon;
REVOKE CREATE ON SCHEMA public FROM authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- ============================================================
-- SELESAI 0023
-- ============================================================
