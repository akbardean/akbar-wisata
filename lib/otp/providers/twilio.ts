import "server-only";
import type { OtpProvider } from "./types";

/** Pengiriman OTP lewat SMS Twilio (kredensial dibaca dari env). */
export const twilioProvider: OtpProvider = {
  name: "twilio",

  async send(phoneE164: string, message: string): Promise<void> {
    const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const token = process.env.TWILIO_AUTH_TOKEN?.trim();
    const from = process.env.TWILIO_FROM?.trim();
    if (!sid || !token || !from) {
      throw new Error("Kredensial Twilio belum dikonfigurasi.");
    }

    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: phoneE164, From: from, Body: message }),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      throw new Error(`Gagal mengirim OTP via Twilio (${response.status}).`);
    }
  },
};
