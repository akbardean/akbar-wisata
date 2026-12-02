import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types";
import { isSupabaseConfigured } from "@/lib/utils";
import { authCookieOptions } from "@/lib/security/cookies";
import { createInstrumentedFetch } from "./instrumented-fetch";

/**
 * Klien server dengan cookie sesi (async). Dipakai untuk auth & data milik user.
 * Mengembalikan null bila Supabase belum dikonfigurasi.
 *
 * Dibungkus React `cache()` agar satu request hanya membuat satu klien,
 * meski dipanggil layout, page, dan helper auth sekaligus.
 */
export const createClient = cache(
  async (): Promise<SupabaseClient<Database> | null> => {
    if (!isSupabaseConfigured()) return null;

    const cookieStore = await cookies();

    return createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
      {
        global: { fetch: createInstrumentedFetch() },
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) => {
                cookieStore.set(name, value, {
                  ...options,
                  ...authCookieOptions(),
                });
              });
            } catch {
              // Dipanggil dari Server Component; aman untuk diabaikan.
            }
          },
        },
      },
    );
  },
);
