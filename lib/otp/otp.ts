import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

const HASH_FORMAT = /^[0-9a-f]{64}$/i;

export function otpSecret(): string {
  const secret = process.env.OTP_HASH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error("OTP_HASH_SECRET belum dikonfigurasi dengan benar.");
  }
  return secret;
}

/** 6 digit angka, dibuat dengan crypto.randomInt (tidak bias). */
export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** HMAC-SHA256 dari kode OTP — OTP polos TIDAK pernah disimpan di database. */
export function hashOtp(code: string, secret: string = otpSecret()): string {
  return createHmac("sha256", secret).update(`otp:${code}`).digest("hex");
}

/** Perbandingan hash yang tahan timing attack. */
export function verifyOtpHash(
  code: string,
  hash: string,
  secret: string = otpSecret(),
): boolean {
  if (typeof hash !== "string" || !HASH_FORMAT.test(hash)) return false;
  const stored = Buffer.from(hash, "hex");
  const expected = Buffer.from(hashOtp(code, secret), "hex");
  return stored.length === expected.length && timingSafeEqual(stored, expected);
}

/** Hash IP untuk keperluan rate limit (IP mentah tidak disimpan). */
export function hashIp(ip: string, secret: string = otpSecret()): string {
  return createHmac("sha256", secret).update(`ip:${ip}`).digest("hex");
}
