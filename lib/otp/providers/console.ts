import "server-only";
import type { OtpProvider } from "./types";
import { maskPhone } from "@/lib/utils";

/**
 * Provider development. Mencetak pesan (berisi OTP) ke terminal HANYA saat
 * NODE_ENV !== 'production'. Di production sengaja melempar error agar
 * kode OTP tidak pernah bocor ke log server.
 */
export const consoleProvider: OtpProvider = {
  name: "console",

  async send(phoneE164: string, message: string): Promise<void> {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Provider console tidak tersedia di produksi. Gunakan fonnte atau twilio.",
      );
    }
    console.info(`[OTP][console] -> ${maskPhone(phoneE164)}: ${message}`);
  },
};
