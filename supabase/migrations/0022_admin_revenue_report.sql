-- ============================================================
-- Migrasi 0022 — LAPORAN PENDAPATAN ADMIN (Akbar Wisata)
-- Jalankan SETELAH 0021_admin_revenue_summary.sql. Idempoten.
--
-- Isi:
--   1. public.admin_revenue_report(p_from, p_to, p_type)
--      Agregasi lengkap di database: ringkasan + perbandingan periode
--      sebelumnya, per bulan, per hari (periode pendek), per jenis,
--      layanan terlaris, promo terpakai, dan metode pembayaran.
--   2. public.admin_revenue_transactions(p_from, p_to, p_type,
--         p_limit, p_offset, p_search)
--      Daftar transaksi terbayar dengan pagination & pencarian, plus
--      jumlah total hasil. Dipakai tabel & ekspor CSV di server.
--   3. Kedua fungsi: SECURITY DEFINER, SET search_path = public,
--      menolak non-admin, GRANT EXECUTE HANYA untuk authenticated.
--
-- Definisi (selaras dengan 0021):
--   payment_status = 'paid', status <> 'dibatalkan'
--   nominal  = final_price bila > 0, sebaliknya total_price
--   tanggal  = paid_at bila ada, sebaliknya created_at (Asia/Jakarta)
--   refund_status = 'selesai' dihitung sebagai refund dan dikurangkan
--     pada pendapatan bersih (pendapatan kotor tetap menghitung semua
--     pesanan lunas agar cocok dengan jumlah transaksi paid).
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_revenue_report(
  p_from date,
  p_to date,
  p_type text DEFAULT 'all'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz constant text := 'Asia/Jakarta';
  v_from timestamptz := p_from::timestamp AT TIME ZONE v_tz;
  v_to timestamptz := (p_to + 1)::timestamp AT TIME ZONE v_tz;
  v_prev_from timestamptz := v_from - (v_to - v_from);
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
    RAISE EXCEPTION 'Rentang tanggal tidak valid.' USING ERRCODE = '22023';
  END IF;
  IF (p_to - p_from) > 1095 THEN
    RAISE EXCEPTION 'Rentang tanggal maksimal 3 tahun.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_type, 'all') NOT IN ('all', 'bus', 'hotel', 'tour') THEN
    RAISE EXCEPTION 'Jenis pesanan tidak dikenal.' USING ERRCODE = '22023';
  END IF;

  WITH paid AS (
    SELECT
      b.type::text AS type,
      coalesce(b.item_name, '-') AS item_name,
      b.discount_id,
      b.payment_method,
      coalesce(b.paid_at, b.created_at) AS paid_on,
      to_char((coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz), 'YYYY-MM') AS month_key,
      (coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz)::date AS local_date,
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount,
      coalesce(b.discount_amount, 0) AS discount,
      coalesce(b.refund_status, '') AS refund_status
    FROM public.bookings b
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.paid_at, b.created_at) >= v_from
      AND coalesce(b.paid_at, b.created_at) < v_to
      AND (p_type = 'all' OR b.type::text = p_type)
  ),
  prev AS (
    SELECT
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount,
      coalesce(b.discount_amount, 0) AS discount,
      coalesce(b.refund_status, '') AS refund_status
    FROM public.bookings b
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.paid_at, b.created_at) >= v_prev_from
      AND coalesce(b.paid_at, b.created_at) < v_from
      AND (p_type = 'all' OR b.type::text = p_type)
  ),
  summary AS (
    SELECT
      coalesce(sum(amount), 0)::bigint AS total,
      count(*)::bigint AS orders,
      coalesce(sum(discount), 0)::bigint AS discount,
      coalesce(sum(amount) FILTER (WHERE refund_status = 'selesai'), 0)::bigint AS refund
    FROM paid
  ),
  prev_summary AS (
    SELECT
      coalesce(sum(amount), 0)::bigint AS total,
      count(*)::bigint AS orders,
      coalesce(sum(discount), 0)::bigint AS discount,
      coalesce(sum(amount) FILTER (WHERE refund_status = 'selesai'), 0)::bigint AS refund
    FROM prev
  ),
  month_keys AS (
    SELECT to_char(g.d, 'YYYY-MM') AS month_key
    FROM generate_series(
      date_trunc('month', p_from::timestamp),
      date_trunc('month', p_to::timestamp),
      '1 month'::interval
    ) AS g(d)
  ),
  monthly AS (
    SELECT
      m.month_key,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'bus'), 0)::bigint AS bus,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'hotel'), 0)::bigint AS hotel,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'tour'), 0)::bigint AS tour,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(p.paid_on)::bigint AS orders,
      coalesce(sum(p.discount), 0)::bigint AS discount,
      coalesce(sum(p.amount) FILTER (WHERE p.refund_status = 'selesai'), 0)::bigint AS refund
    FROM month_keys m
    LEFT JOIN paid p ON p.month_key = m.month_key
    GROUP BY m.month_key
  ),
  daily AS (
    SELECT
      to_char(g.d, 'YYYY-MM-DD') AS date_key,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'bus'), 0)::bigint AS bus,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'hotel'), 0)::bigint AS hotel,
      coalesce(sum(p.amount) FILTER (WHERE p.type = 'tour'), 0)::bigint AS tour,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(p.paid_on)::bigint AS orders
    FROM generate_series(p_from, p_to, '1 day'::interval) AS g(d)
    LEFT JOIN paid p ON p.local_date = g.d::date
    WHERE (p_to - p_from) <= 45
    GROUP BY g.d
  ),
  per_type AS (
    SELECT
      p.type,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders,
      coalesce(sum(p.discount), 0)::bigint AS discount,
      coalesce(sum(p.amount) FILTER (WHERE p.refund_status = 'selesai'), 0)::bigint AS refund
    FROM paid p
    GROUP BY p.type
  ),
  top_services AS (
    SELECT
      p.type,
      p.item_name AS name,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM paid p
    GROUP BY p.type, p.item_name
    ORDER BY total DESC, orders DESC
    LIMIT 5
  ),
  top_promos AS (
    SELECT
      coalesce(d.code, '-') AS code,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM paid p
    LEFT JOIN public.discounts d ON d.id = p.discount_id
    WHERE p.discount_id IS NOT NULL
    GROUP BY coalesce(d.code, '-')
    ORDER BY orders DESC, total DESC
    LIMIT 5
  ),
  payment_methods AS (
    SELECT
      coalesce(p.payment_method, 'lainnya') AS method,
      coalesce(sum(p.amount), 0)::bigint AS total,
      count(*)::bigint AS orders
    FROM paid p
    GROUP BY coalesce(p.payment_method, 'lainnya')
    ORDER BY total DESC
  )
  SELECT jsonb_build_object(
    'summary', jsonb_build_object(
      'total', s.total,
      'orders', s.orders,
      'avg_order', coalesce(round(s.total::numeric / nullif(s.orders, 0), 0), 0)::bigint,
      'discount_total', s.discount,
      'refund_total', s.refund,
      'net', s.total - s.refund,
      'previous_total', ps.total,
      'previous_orders', ps.orders,
      'previous_avg_order', coalesce(round(ps.total::numeric / nullif(ps.orders, 0), 0), 0)::bigint,
      'previous_discount_total', ps.discount,
      'previous_refund_total', ps.refund,
      'previous_net', ps.total - ps.refund
    ),
    'months', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'month', month_key,
        'bus', bus, 'hotel', hotel, 'tour', tour,
        'total', total, 'orders', orders,
        'discount', discount, 'refund', refund,
        'net', total - refund
      ) ORDER BY month_key)
      FROM monthly
    ), '[]'::jsonb),
    'daily', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'date', date_key,
        'bus', bus, 'hotel', hotel, 'tour', tour,
        'total', total, 'orders', orders
      ) ORDER BY date_key)
      FROM daily
    ), '[]'::jsonb),
    'types', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'type', type, 'total', total, 'orders', orders,
        'discount', discount, 'refund', refund, 'net', total - refund
      ) ORDER BY total DESC)
      FROM per_type
    ), '[]'::jsonb),
    'top_services', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'type', type, 'name', name, 'total', total, 'orders', orders
      ) ORDER BY total DESC, orders DESC)
      FROM top_services
    ), '[]'::jsonb),
    'top_promos', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'code', code, 'total', total, 'orders', orders
      ) ORDER BY orders DESC, total DESC)
      FROM top_promos
    ), '[]'::jsonb),
    'payment_methods', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'method', method, 'total', total, 'orders', orders
      ) ORDER BY total DESC)
      FROM payment_methods
    ), '[]'::jsonb)
  )
  INTO v_result
  FROM summary s CROSS JOIN prev_summary ps;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revenue_report(date, date, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_revenue_report(date, date, text) TO authenticated;

-- ------------------------------------------------------------
-- 2. TRANSAKSI TERBAYAR (pagination + pencarian)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_revenue_transactions(
  p_from date,
  p_to date,
  p_type text DEFAULT 'all',
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_search text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz constant text := 'Asia/Jakarta';
  v_from timestamptz := p_from::timestamp AT TIME ZONE v_tz;
  v_to timestamptz := (p_to + 1)::timestamp AT TIME ZONE v_tz;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 5000);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_needle text := lower(btrim(coalesce(p_search, '')));
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
    RAISE EXCEPTION 'Rentang tanggal tidak valid.' USING ERRCODE = '22023';
  END IF;
  IF (p_to - p_from) > 1095 THEN
    RAISE EXCEPTION 'Rentang tanggal maksimal 3 tahun.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_type, 'all') NOT IN ('all', 'bus', 'hotel', 'tour') THEN
    RAISE EXCEPTION 'Jenis pesanan tidak dikenal.' USING ERRCODE = '22023';
  END IF;

  WITH base AS (
    SELECT
      b.id,
      b.order_id,
      b.type::text AS type,
      coalesce(b.item_name, '-') AS item_name,
      coalesce(pr.full_name, 'Pengguna') AS customer,
      coalesce(pr.phone, '') AS phone,
      b.payment_method,
      coalesce(b.discount_amount, 0) AS discount,
      coalesce(b.refund_status, '') AS refund_status,
      CASE
        WHEN coalesce(b.final_price, 0) > 0 THEN b.final_price
        ELSE b.total_price
      END AS amount,
      to_char(
        (coalesce(b.paid_at, b.created_at) AT TIME ZONE v_tz),
        'YYYY-MM-DD"T"HH24:MI:SS'
      ) || '+07:00' AS paid_at
    FROM public.bookings b
    LEFT JOIN public.profiles pr ON pr.id = b.user_id
    WHERE b.payment_status = 'paid'
      AND b.status <> 'dibatalkan'
      AND coalesce(b.paid_at, b.created_at) >= v_from
      AND coalesce(b.paid_at, b.created_at) < v_to
      AND (p_type = 'all' OR b.type::text = p_type)
      AND (
        v_needle = ''
        OR lower(coalesce(b.item_name, '')) LIKE '%' || v_needle || '%'
        OR lower(coalesce(b.order_id, '')) LIKE '%' || v_needle || '%'
        OR lower(coalesce(pr.full_name, '')) LIKE '%' || v_needle || '%'
        OR lower(coalesce(pr.phone, '')) LIKE '%' || v_needle || '%'
      )
  ),
  total_count AS (SELECT count(*)::bigint AS n FROM base),
  page AS (
    SELECT * FROM base ORDER BY paid_at DESC, id DESC LIMIT v_limit OFFSET v_offset
  )
  SELECT jsonb_build_object(
    'total', (SELECT n FROM total_count),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', id,
        'order_id', coalesce(order_id, substring(id::text from 1 for 8)),
        'paid_at', paid_at,
        'customer', customer,
        'type', type,
        'item_name', item_name,
        'amount', amount,
        'discount', discount,
        'payment_method', coalesce(payment_method, '-'),
        'refund_status', refund_status
      ) ORDER BY paid_at DESC)
      FROM page
    ), '[]'::jsonb)
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revenue_transactions(date, date, text, integer, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_revenue_transactions(date, date, text, integer, integer, text) TO authenticated;

-- ============================================================
-- SELESAI 0022
-- ============================================================
