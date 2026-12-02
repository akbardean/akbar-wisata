import "server-only";

/**
 * Opsi cookie sesi yang eksplisit dan aman.
 * `secure` hanya aktif di produksi agar login HTTP di localhost tetap jalan.
 */
export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}
