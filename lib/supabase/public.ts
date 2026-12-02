import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types";
import { isSupabaseConfigured } from "@/lib/utils";
import { createInstrumentedFetch } from "./instrumented-fetch";

let publicClient: SupabaseClient<Database> | null = null;

/**
 * Klien anonim stateless (tanpa cookie). Aman dipakai di dalam `use cache`.
 */
export function getPublicClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;
  if (!publicClient) {
    publicClient = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: createInstrumentedFetch() },
      },
    );
  }
  return publicClient;
}
