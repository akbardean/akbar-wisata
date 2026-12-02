import "server-only";
import type { OtpProvider } from "./types";
import { consoleProvider } from "./console";
import { fonnteProvider } from "./fonnte";
import { twilioProvider } from "./twilio";

export type { OtpProvider } from "./types";

/** Pesan OTP yang sama untuk semua provider. */
export function otpMessage(code: string): string {
  return `Kode OTP Akbar Wisata: ${code}. Berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`;
}

/** Pilih provider lewat env OTP_PROVIDER (default: console). */
export function getOtpProvider(): OtpProvider {
  const name = (process.env.OTP_PROVIDER ?? "console").trim().toLowerCase();
  switch (name) {
    case "console":
      return consoleProvider;
    case "fonnte":
      return fonnteProvider;
    case "twilio":
      return twilioProvider;
    default:
      throw new Error("OTP_PROVIDER tidak dikenal. Gunakan console, fonnte, atau twilio.");
  }
}
