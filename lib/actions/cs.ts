"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth";
import { csSchema } from "@/lib/validations/auth";
import type { ActionState } from "@/lib/actions/auth";

// Rate limit sederhana per IP (in-memory, per instance server).
// Cukup untuk menahan spam dasar tanpa dependensi tambahan.
const RATE_LIMIT_MS = 10_000;
const lastSentAt = new Map<string, number>();

function clientIp(h: Headers): string {
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return h.get("x-real-ip") ?? "unknown";
}

export async function sendCsMessage(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Honeypot: kolom tersembunyi yang tidak diisi manusia. Bila terisi,
  // pura-pura sukses supaya bot tidak tahu ia terdeteksi.
  const honeypot = formData.get("website");
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return {
      success: "Pesan Anda telah terkirim. Tim kami akan segera menghubungi Anda.",
    };
  }

  const parsed = csSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    subject: formData.get("subject") ?? "",
    phone: formData.get("phone") ?? "",
    message: formData.get("message"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const hdrs = await headers();
  const ip = clientIp(hdrs);
  const now = Date.now();
  const last = lastSentAt.get(ip);
  if (last !== undefined && now - last < RATE_LIMIT_MS) {
    return {
      error: "Terlalu cepat mengirim pesan. Tunggu beberapa detik lalu coba lagi.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi. Isi file .env.local." };
  }

  const user = await getAuthSession();

  const payload = {
    user_id: user?.id ?? null,
    name: parsed.data.name,
    email: parsed.data.email,
    subject:
      typeof parsed.data.subject === "string" && parsed.data.subject.trim()
        ? parsed.data.subject.trim()
        : null,
    phone:
      typeof parsed.data.phone === "string" && parsed.data.phone.trim()
        ? parsed.data.phone.trim()
        : null,
    message: parsed.data.message,
  };

  const { error } = await supabase.from("cs_messages").insert(payload);

  if (error) {
    // Migrasi 0010 belum dijalankan (kolom subject/phone belum ada):
    // tetap kirim dengan kolom dasar agar pesan tidak hilang.
    if (error.code === "42703") {
      const basic = await supabase.from("cs_messages").insert({
        user_id: payload.user_id,
        name: payload.name,
        email: payload.email,
        message: payload.message,
      });
      if (!basic.error) {
        if (lastSentAt.size > 1000) lastSentAt.clear();
        lastSentAt.set(ip, Date.now());
        revalidatePath("/cs");
        return {
          success:
            "Pesan Anda telah terkirim. Tim kami akan segera menghubungi Anda.",
        };
      }
      return { error: `Gagal mengirim pesan: ${basic.error.message}` };
    }

    // user_id foreign key menunjuk tabel profiles: bila baris profil belum
    // terbuat (mis. baru daftar via OAuth), ulangi sebagai pesan tamu.
    if (error.code === "23503" && payload.user_id) {
      const retry = await supabase
        .from("cs_messages")
        .insert({ ...payload, user_id: null });
      if (!retry.error) {
        lastSentAt.set(ip, Date.now());
        revalidatePath("/cs");
        return {
          success:
            "Pesan Anda telah terkirim. Tim kami akan segera menghubungi Anda.",
        };
      }
      return { error: `Gagal mengirim pesan: ${retry.error.message}` };
    }

    if (error.code === "42501") {
      return {
        error:
          "Izin database belum lengkap. Jalankan supabase/migrations/0010_cs_admin.sql lalu coba lagi.",
      };
    }
    return { error: `Gagal mengirim pesan: ${error.message}` };
  }

  if (lastSentAt.size > 1000) lastSentAt.clear();
  lastSentAt.set(ip, Date.now());
  revalidatePath("/cs");
  return {
    success: "Pesan Anda telah terkirim. Tim kami akan segera menghubungi Anda.",
  };
}
