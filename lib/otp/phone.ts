import "server-only";

/** Normalisasi nomor Indonesia ke format E.164 (+62...). */
export class PhoneValidationError extends Error {
  constructor(message = "Nomor telepon Indonesia tidak valid") {
    super(message);
    this.name = "PhoneValidationError";
  }
}

/**
 * Menerima 08xx, 8xx, +62xx, dan 62xx (boleh mengandung spasi/tanda baca).
 * Hasil selalu +62 + 10-13 digit angka nasional, diawali angka 8.
 */
export function normalizePhone(raw: string | null | undefined): string {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new PhoneValidationError("Nomor telepon wajib diisi");
  }

  const text = raw.trim();
  if (!/^[0-9+()\-\s.]+$/.test(text)) {
    throw new PhoneValidationError();
  }

  const digits = text.replace(/\D/g, "");
  let national: string;

  if (digits.startsWith("62")) {
    national = digits.slice(2);
  } else if (digits.startsWith("0")) {
    national = digits.slice(1);
  } else if (digits.startsWith("8")) {
    national = digits;
  } else {
    throw new PhoneValidationError();
  }

  // Nomor seluler Indonesia diawali 8; 10-13 digit setelah kode negara.
  if (!/^8\d+$/.test(national) || national.length < 10 || national.length > 13) {
    throw new PhoneValidationError();
  }

  return `+62${national}`;
}

/** Versi aman untuk pemakaian di zod/refine (tidak melempar). */
export function tryNormalizePhone(raw: string | null | undefined): string | null {
  try {
    return normalizePhone(raw);
  } catch {
    return null;
  }
}
