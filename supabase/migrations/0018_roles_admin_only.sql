-- ============================================================
-- 0018_roles_admin_only.sql (Akbar Wisata)
-- Jalankan SETELAH 0017_terms_and_legal.sql. Idempoten (aman diulang).
--
-- Isi:
--   1. Konversi data lama: superadmin -> admin
--   2. Constraint profiles.role hanya ('user','admin')
--   3. is_admin(), trigger pelindung role, dan admin_set_role disesuaikan
--
-- Migrasi lama (0001-0017) TIDAK diubah.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Data lama: tidak ada lagi superadmin
-- ------------------------------------------------------------
UPDATE public.profiles
SET role = 'admin', updated_at = now()
WHERE role = 'superadmin';

-- ------------------------------------------------------------
-- 2. Constraint role
-- ------------------------------------------------------------
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'admin'));

-- ------------------------------------------------------------
-- 3a. is_admin() — hanya 'admin'
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 3b. Trigger pelindung perubahan role (dipertahankan, tanpa superadmin)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_role_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin mengubah role pengguna.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_profiles_role_guard ON public.profiles;
CREATE TRIGGER trg_profiles_role_guard
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_role_guard();

-- ------------------------------------------------------------
-- 3c. admin_set_role — hanya user/admin + cegah self-demotion
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_admin_count integer;
BEGIN
  IF v_caller IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses admin.';
  END IF;
  IF p_role NOT IN ('user', 'admin') THEN
    RAISE EXCEPTION 'Role tidak dikenal.';
  END IF;
  IF p_user_id = v_caller AND p_role = 'user' THEN
    SELECT count(*) INTO v_admin_count
    FROM public.profiles
    WHERE role = 'admin' AND id <> v_caller;
    IF v_admin_count = 0 THEN
      RAISE EXCEPTION 'Tidak dapat menurunkan role Anda sendiri karena Anda satu-satunya admin.';
    END IF;
  END IF;

  UPDATE public.profiles
  SET role = p_role, updated_at = now()
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak ditemukan.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_role(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid, text) TO authenticated;

-- ============================================================
-- SELESAI 0018
-- ============================================================
