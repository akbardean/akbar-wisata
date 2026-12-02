import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types";

export type LegalPage = Database["public"]["Tables"]["legal_pages"]["Row"];

/**
 * Konten halaman legal diambil dari tabel `legal_pages` di database.
 * Memakai klien anonim stateless agar bisa berada di dalam `use cache`
 * dan masuk ke static shell (tidak membaca cookie/sesi).
 */
export async function getLegalPage(slug: string): Promise<LegalPage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`legal-page:${slug}`);

  const supabase = getPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("legal_pages")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) return null;
  return data as LegalPage;
}
