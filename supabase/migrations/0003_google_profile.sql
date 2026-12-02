-- Migrasi 0003 — Dukungan Profil Google/OAuth (Akbar Wisata)
-- Jalankan SETELAH 0001_schema.sql & 0002_grants_and_policies.sql.
-- Idempoten (aman dijalankan berulang).
--
-- Latar belakang: user Google tidak mengisi nomor HP, dan metadata OAuth
-- membawa full_name/name serta avatar_url/picture (bukan field phone).
-- Trigger lama tidak menyalin avatar_url sehingga foto profil Google
-- tidak muncul di Navbar.

-- 1) Perbarui trigger handle_new_user:
--    - full_name: full_name -> name -> bagian depan email
--    - phone    : boleh NULL (user Google tidak mengisinya)
--    - avatar_url: avatar_url -> picture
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

-- 2) Backfill untuk user yang sudah terdaftar (termasuk user Google):
--    isi avatar_url/full_name dari metadata auth bila masih kosong.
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
