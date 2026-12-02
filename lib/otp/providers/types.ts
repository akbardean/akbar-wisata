import "server-only";

/** Antarmuka penyedia pengirim kode OTP. */
export interface OtpProvider {
  readonly name: string;
  send(phoneE164: string, message: string): Promise<void>;
}
