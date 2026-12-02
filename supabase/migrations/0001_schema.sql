# Migrasi Schema Supabase Akbar Wisata

Migrasi ini membuat tabel-tabel yang diperlukan untuk aplikasi Akbar Wisata (profil, bus, hotel, kamar, paket tour, pemesanan, dan pesan customer service).

## Cara menjalankan
1. Buka [Supabase Dashboard](https://app.supabase.com/) → Proyek Anda → SQL Editor
2. Salin seluruh isi file ini dan jalankan (Run)
3. (Opsional) Jalankan `supabase/seed.sql` setelah migrasi ini

## Tabel & Relasi
- `profiles` 1:1 dengan `auth.users`
- `buses` master data bus/travel
- `hotels` master data hotel
- `rooms` kamar per hotel (FK -> hotels)
- `tour_packages` paket tour
- `bookings` pemesanan (FK -> profiles)
- `cs_messages` pesan bantuan

## Catatan
- `updated_at` otomatis pada `profiles`
- Enum `booking_type` & `booking_status` disesuaikan dengan tipe aplikasi
- `itinerary`, `details`, dll. menggunakan tipe `jsonb` kompatibel dengan tipe `Json` di aplikasi
- `storage` belum dibuat secara otomatis di file ini; buat bucket `avatars` (public) jika ingin mengunggah foto profil

```sql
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
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'phone'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```