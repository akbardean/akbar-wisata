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
