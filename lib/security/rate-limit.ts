import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { getAdminClient } from "@/lib/supabase/admin";

/**
 * Rate limiting berbasis database (security_events), aman untuk serverless.
 * Kunci adalah HMAC dari aksi + IP yang sudah di-hash — IP mentah tidak
 * pernah disimpan. Bila secret tidak tersedia, limit dilewati (fail-open)
 * agar alur login/registrasi tidak terblokir di lingkungan tanpa konfigurasi.
 */

const LIMITS: Record<string, { max: number; window: number }> = {
  login: { max: 10, window: 600 },
  register: { max: 5, window: 3600 },
  "payment-create": { max: 20, window: 600 },
  "admin-search": { max: 120, window: 60 },
};

function signingSecret(): string | null {
  const secret =
    process.env.OTP_HASH_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

export async function allowAction(action: string): Promise<boolean> {
  const secret = signingSecret();
  if (!secret) return true;

  const admin = getAdminClient();
  if (!admin) return true;

  const hdrs = await headers();
  const rawIp =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip") ||
    "unknown";

  const keyHash = createHmac("sha256", secret)
    .update(`${action}:${rawIp}`)
    .digest("hex");
  const rule = LIMITS[action] ?? { max: 30, window: 300 };

  const { data, error } = await admin.rpc("security_rate_limit", {
    p_key_hash: keyHash,
    p_max: rule.max,
    p_window_seconds: rule.window,
  });
  if (error) return true; // fail-open: gangguan audit tidak mengunci pengguna
  return data !== false;
}

/** Perbandingan rahasia tahan timing attack (webhook, cron). */
export function safeSecretEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
