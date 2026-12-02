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
