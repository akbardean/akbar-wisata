"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getAuthSession } from "@/lib/auth";
import {
  generateOtp,
  getOtpProvider,
  hashIp,
  hashOtp,
  normalizePhone,
  otpMessage,
  tryNormalizePhone,
  verifyOtpHash,
} from "@/lib/otp";
import { getAdminClient } from "@/lib/supabase/admin";
import { logSecurityEvent } from "@/lib/security/audit";
import { createClient } from "@/lib/supabase/server";

export interface OtpActionResult {
  ok: boolean;
  message: string;
}

const COOLDOWN_MS = 60_000;
const TTL_MS = 5 * 60_000;
const MAX_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

const requestSchema = z
  .object({
    phone: z.string().trim().min(1, "Nomor telepon wajib diisi"),
  })
  .refine((value) => tryNormalizePhone(value.phone) !== null, {
    message: "Nomor telepon Indonesia tidak valid",
    path: ["phone"],
  });

const verifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Kode OTP harus 6 digit"),
});

function configError(): OtpActionResult {
  return { ok: false, message: "Layanan verifikasi belum dikonfigurasi." };
}

/**
 * Minta kode OTP. Semua batasan dihitung dari tabel phone_otps di database,
 * bukan memori proses — tetap bekerja pada deployment serverless dengan
 * beberapa instance. Catatan: IP berasal dari header proxy dan dapat
 * dipalsukan bila aplikasi tidak berada di balik reverse proxy tepercaya.
 */
export async function requestOtp(input: unknown): Promise<OtpActionResult> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Nomor telepon tidak valid",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, message: "Supabase belum dikonfigurasi." };
  }
  const session = await getAuthSession();
  if (!session) {
    return { ok: false, message: "Anda harus masuk terlebih dahulu." };
  }
  const admin = getAdminClient();
  if (!admin) return configError();

  const phone = normalizePhone(parsed.data.phone);

  // Nomor yang sudah diverifikasi akun lain tidak boleh dipakai ulang.
  // Pesan sengaja generik agar tidak membocorkan status akun lain.
  const { data: owner } = await admin
    .from("profiles")
    .select("id")
    .eq("phone", phone)
    .not("phone_verified_at", "is", null)
    .maybeSingle();
  if (owner && owner.id !== session.id) {
    return { ok: false, message: "Nomor telepon tidak dapat digunakan." };
  }

  let ipHash: string;
  let codeHash: string;
  let code: string;
  try {
    const h = await headers();
    const rawIp =
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip") ||
      "unknown";
    ipHash = hashIp(rawIp);
    code = generateOtp();
    codeHash = hashOtp(code);
  } catch {
    return configError();
  }

  const nowMs = Date.now();
  const since = new Date(nowMs - 60 * 60_000).toISOString();
  const { data: recent, error: recentError } = await admin
    .from("phone_otps")
    .select("created_at, ip_hash")
    .eq("user_id", session.id)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(50);
  if (recentError) {
    return { ok: false, message: "Gagal memeriksa permintaan OTP. Coba lagi." };
  }

  const rows = recent ?? [];
  if (rows.length > 0) {
    const last = new Date(rows[0].created_at).getTime();
    const elapsed = nowMs - last;
    if (Number.isFinite(elapsed) && elapsed < COOLDOWN_MS) {
      const detik = Math.max(1, Math.ceil((COOLDOWN_MS - elapsed) / 1000));
      return {
        ok: false,
        message: `Tunggu ${detik} detik sebelum meminta kode lagi.`,
      };
    }
  }
  if (
    rows.length >= MAX_PER_HOUR ||
    rows.filter((row) => row.ip_hash === ipHash).length >= MAX_PER_HOUR
  ) {
    return {
      ok: false,
      message: "Terlalu banyak permintaan kode. Coba lagi nanti.",
    };
  }

  // Batalkan OTP lama yang belum terpakai untuk user ini.
  await admin
    .from("phone_otps")
    .update({ consumed_at: new Date(nowMs).toISOString() })
    .eq("user_id", session.id)
    .is("consumed_at", null);

  const expiresAt = new Date(nowMs + TTL_MS).toISOString();
  const { error: insertError } = await admin.from("phone_otps").insert({
    user_id: session.id,
    phone,
    code_hash: codeHash,
    expires_at: expiresAt,
    attempts: 0,
    consumed_at: null,
    ip_hash: ipHash,
  });
  if (insertError) {
    return { ok: false, message: "Gagal membuat kode OTP. Coba lagi." };
  }

  try {
    await getOtpProvider().send(phone, otpMessage(code));
  } catch {
    // Jangan pernah menuliskan kode OTP atau nomor lengkap ke log.
    await admin
      .from("phone_otps")
      .update({ consumed_at: new Date().toISOString() })
      .eq("user_id", session.id)
      .eq("phone", phone)
      .is("consumed_at", null);
    return { ok: false, message: "Gagal mengirim kode OTP. Coba lagi nanti." };
  }

  return { ok: true, message: "Kode OTP telah dikirim. Periksa pesan Anda." };
}

/** Verifikasi kode OTP. Idempoten bila nomor sudah terverifikasi. */
export async function verifyOtp(input: unknown): Promise<OtpActionResult> {
  const parsed = verifySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Kode OTP tidak valid",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, message: "Supabase belum dikonfigurasi." };
  }
  const session = await getAuthSession();
  if (!session) {
    return { ok: false, message: "Anda harus masuk terlebih dahulu." };
  }
  const admin = getAdminClient();
  if (!admin) return configError();

  const { data: profile } = await admin
    .from("profiles")
    .select("phone, phone_verified_at")
    .eq("id", session.id)
    .maybeSingle();
  if (profile?.phone_verified_at) {
    return { ok: true, message: "Nomor telepon sudah terverifikasi." };
  }

  const nowIso = new Date().toISOString();
  const { data: otp, error: otpError } = await admin
    .from("phone_otps")
    .select("id, code_hash, attempts, phone")
    .eq("user_id", session.id)
    .is("consumed_at", null)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (otpError) {
    return { ok: false, message: "Gagal memeriksa kode OTP. Coba lagi." };
  }
  if (!otp) {
    return {
      ok: false,
      message: "Kode OTP tidak valid atau kedaluwarsa. Minta kode baru.",
    };
  }

  if (otp.attempts >= MAX_ATTEMPTS) {
    await admin
      .from("phone_otps")
      .update({ consumed_at: nowIso })
      .eq("id", otp.id);
    return {
      ok: false,
      message: "Kode OTP sudah hangus. Minta kode baru.",
    };
  }

  let valid = false;
  try {
    valid = verifyOtpHash(parsed.data.code, otp.code_hash);
  } catch {
    return configError();
  }

  if (!valid) {
    await logSecurityEvent({
      eventType: "otp_failed",
      severity: "warning",
      actorId: session.id,
      targetType: "phone_otps",
      detail: { reason: "invalid_code" },
    });
    const attempts = otp.attempts + 1;
    const habis = attempts >= MAX_ATTEMPTS;
    await admin
      .from("phone_otps")
      .update({
        attempts,
        ...(habis ? { consumed_at: new Date().toISOString() } : {}),
      })
      .eq("id", otp.id);
    return {
      ok: false,
      message: habis
        ? "Kode OTP salah. Kode hangus. Minta kode baru."
        : `Kode OTP salah. Sisa ${MAX_ATTEMPTS - attempts} percobaan.`,
    };
  }

  // Tandai terpakai (idempoten) lalu simpan nomor E.164 + waktu verifikasi.
  await admin
    .from("phone_otps")
    .update({ consumed_at: nowIso })
    .eq("id", otp.id)
    .is("consumed_at", null);

  const { error: updateError } = await admin
    .from("profiles")
    .update({ phone: otp.phone, phone_verified_at: nowIso })
    .eq("id", session.id);

  if (updateError) {
    if (updateError.code === "23505" || /duplicate/i.test(updateError.message)) {
      return {
        ok: false,
        message: "Nomor telepon sudah digunakan akun lain.",
      };
    }
    return { ok: false, message: "Gagal menyimpan verifikasi. Coba lagi." };
  }

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true, message: "Nomor telepon berhasil diverifikasi." };
}
