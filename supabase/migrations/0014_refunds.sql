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
