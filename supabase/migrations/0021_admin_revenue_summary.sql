-- ============================================================
-- Migrasi 0021 — RINGKASAN PENDAPATAN ADMIN (Akbar Wisata)
-- Jalankan SETELAH 0020_phone_otp_verification.sql. Idempoten.
--
-- Isi:
--   1. Fungsi SECURITY DEFINER public.admin_revenue_summary(p_months)
--      yang menghitung agregasi pendapatan DI DATABASE (bukan menarik
--      semua baris ke client):
--        - total & jumlah pesanan terbayar untuk periode terpilih
--        - total & jumlah pesanan untuk periode SEBELUMNYA yang sama
--        - pendapatan per bulan per jenis (bus, hotel, tour)
--      Semua pengelompokan bulan memakai zona waktu Asia/Jakarta.
--   2. GRANT EXECUTE HANYA untuk authenticated; fungsi menolak non-admin.
--   3. Index ekspresi untuk mempercepat agregasi.
--
-- Definisi pendapatan:
--   payment_status = 'paid'
--   status <> 'dibatalkan'
--   refund_status <> 'selesai'
--   nominal  = final_price bila > 0, sebaliknya total_price
--   tanggal  = paid_at bila ada, sebaliknya created_at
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
