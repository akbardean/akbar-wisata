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
