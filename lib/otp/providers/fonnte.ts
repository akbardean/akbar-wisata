import "server-only";
import type { OtpProvider } from "./types";

/** Pengiriman OTP lewat WhatsApp Fonnte (token dibaca dari env). */
export const fonnteProvider: OtpProvider = {
  name: "fonnte",

  async send(phoneE164: string, message: string): Promise<void> {
    const token = process.env.FONNTE_TOKEN?.trim();
    if (!token) {
      throw new Error("FONNTE_TOKEN belum dikonfigurasi.");
    }

    const response = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        target: phoneE164.replace(/^\+/, ""),
        message,
        countryCode: "62",
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Gagal mengirim OTP via Fonnte (${response.status}).`);
    }

    const result = (await response.json().catch(() => null)) as {
      status?: boolean | string;
      reason?: string;
    } | null;
    if (result && (result.status === false || result.status === "false")) {
      throw new Error(
        `Gagal mengirim OTP via Fonnte: ${result.reason ?? "ditolak"}.`,
      );
    }
  },
};
