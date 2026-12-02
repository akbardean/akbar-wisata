import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { roleIsAdmin } from "@/lib/utils";

/**
 * Penjaga bersama untuk API laporan pendapatan.
 * Mengembalikan Response bila request tidak sah, atau null bila boleh lanjut.
 * Fungsi RPC yang dipanggil route juga melakukan cek is_admin() sendiri.
 */
export async function revenueAuthError(): Promise<Response | null> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 },
    );
  }
  if (!roleIsAdmin(user.profile?.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 503 },
    );
  }
  return null;
}
