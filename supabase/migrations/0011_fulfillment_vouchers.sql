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
