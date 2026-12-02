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
