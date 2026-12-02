-- ============================================================
-- Migrasi 0023 — HARDENING KEAMANAN (Akbar Wisata)
-- Jalankan SETELAH 0022_admin_revenue_report.sql. Idempoten.
--
-- Isi:
--   1. Tabel security_events (audit keamanan; TANPA rahasia/OTP/token/
--      nomor penuh). Hanya admin yang boleh membaca.
--   2. RPC log_security_event & security_rate_limit (service role saja).
--      Rate limit berbasis database sehingga bekerja di serverless.
--   3. Trigger audit perubahan role & refund selesai.
--   4. Pastikan RLS aktif pada SELURUH tabel public dan grant schema
--      diperketat (anon tidak punya CREATE).
-- ============================================================

CREATE TABLE IF NOT EXISTS public.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info'
    CHECK (severity IN ('info', 'warning', 'critical')),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  target_type text,
  target_id text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_events_created
  ON public.security_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type
  ON public.security_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_rate_limit
  ON public.security_events ((detail ->> 'key_hash'), created_at DESC)
  WHERE event_type = 'rate_limit';

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.security_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.security_events TO authenticated;

DROP POLICY IF EXISTS "Security events readable by admin" ON public.security_events;
CREATE POLICY "Security events readable by admin" ON public.security_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Tidak ada policy INSERT/UPDATE/DELETE untuk authenticated:
-- penulisan hanya lewat service role / fungsi SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type text,
  p_severity text DEFAULT 'info',
  p_actor_id uuid DEFAULT NULL,
  p_target_type text DEFAULT NULL,
  p_target_id text DEFAULT NULL,
  p_detail jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.security_events
    (event_type, severity, actor_id, target_type, target_id, detail)
  VALUES
    (p_event_type,
     CASE WHEN p_severity IN ('info','warning','critical') THEN p_severity ELSE 'info' END,
     p_actor_id, p_target_type, p_target_id, coalesce(p_detail, '{}'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.log_security_event(text, text, uuid, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_security_event(text, text, uuid, text, text, jsonb) TO service_role;

-- Rate limit database-backed. p_key_hash = HMAC(ips+aksi), bukan IP mentah.
CREATE OR REPLACE FUNCTION public.security_rate_limit(
  p_key_hash text,
  p_max integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
  v_now timestamptz := now();
BEGIN
  -- Kunci tidak valid = fail-open agar tidak mengunci pengguna sah.
  IF p_key_hash IS NULL OR length(p_key_hash) <> 64 THEN
    RETURN true;
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.security_events
  WHERE event_type = 'rate_limit'
    AND detail ->> 'key_hash' = p_key_hash
    AND created_at > v_now - make_interval(secs => p_window_seconds);

  IF v_count >= greatest(coalesce(p_max, 1), 1) THEN
    RETURN false;
  END IF;

  INSERT INTO public.security_events (event_type, severity, target_type, detail)
  VALUES (
    'rate_limit', 'info', 'rate_limit',
    jsonb_build_object(
      'key_hash', p_key_hash,
      'window_seconds', p_window_seconds,
      'max', p_max
    )
  );
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.security_rate_limit(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.security_rate_limit(text, integer, integer) TO service_role;

-- Audit perubahan role (A01/A09).
CREATE OR REPLACE FUNCTION public.audit_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    INSERT INTO public.security_events
      (event_type, severity, actor_id, target_type, target_id, detail)
    VALUES (
      'role_change',
      CASE WHEN NEW.role IN ('admin','superadmin') THEN 'warning' ELSE 'critical' END,
      auth.uid(), 'profiles', NEW.id::text,
      jsonb_build_object('from', OLD.role, 'to', NEW.role)
    );
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_profile_role_change ON public.profiles;
CREATE TRIGGER trg_audit_profile_role_change
  AFTER UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.audit_profile_role_change();

-- Audit refund selesai (A08/A09).
CREATE OR REPLACE FUNCTION public.audit_refund_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.refund_status = 'selesai'
     AND OLD.refund_status IS DISTINCT FROM NEW.refund_status THEN
    INSERT INTO public.security_events
      (event_type, severity, actor_id, target_type, target_id, detail)
    VALUES (
      'refund_completed', 'warning', auth.uid(), 'bookings', NEW.id::text,
      jsonb_build_object('payment_status', NEW.payment_status)
    );
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_refund_completed ON public.bookings;
CREATE TRIGGER trg_audit_refund_completed
  AFTER UPDATE OF refund_status ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.audit_refund_completed();

-- Pastikan RLS aktif di semua tabel public (termasuk tabel baru).
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

-- Grant schema minimal.
REVOKE ALL ON SCHEMA public FROM anon;
REVOKE CREATE ON SCHEMA public FROM authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- ============================================================
-- SELESAI 0023
-- ============================================================
