import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AuthUser, Profile } from "@/types";

export interface AuthSession {
  id: string;
  email: string | null;
}

const PROFILE_FIELDS =
  "id, full_name, phone, phone_verified_at, avatar_url, role, created_at, updated_at";

/**
 * Identitas sesi yang ringan (tanpa query tabel).
 *
 * Memakai `getClaims()`: JWT diverifikasi sekali (JWKS di-cache oleh
 * supabase-js). Bila project masih memakai signing key simetris, supabase-js
 * otomatis fallback ke `getUser()`, jadi hasilnya tetap valid.
 *
 * Di-memoize per request dengan React.cache sehingga Navbar, layout, page,
 * dan server action tidak memanggil auth berkali-kali.
 */
export const getAuthSession = cache(async (): Promise<AuthSession | null> => {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getClaims();
  if (error) return null;

  const claims = data?.claims;
  const id = typeof claims?.sub === "string" ? claims.sub : null;
  if (!id) return null;

  const email = typeof claims?.email === "string" ? claims.email : null;
  return { id, email };
});

/**
 * Mengambil user yang sedang login beserta profilnya.
 * Di-memoize per request dengan React.cache.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await getAuthSession();
  if (!session) return null;

  const supabase = await createClient();
  if (!supabase) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", session.id)
    .maybeSingle();

  return {
    id: session.id,
    email: session.email,
    profile: (profile as Profile | null) ?? null,
  };
});
