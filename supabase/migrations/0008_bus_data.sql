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
