import { z } from "zod";

/** Daftar password umum yang ditolak saat daftar/ganti password. */
const COMMON_PASSWORDS = new Set([
  "password", "password123", "12345678", "123456789", "qwerty123",
  "admin123", "admin12345", "akbarwisata", "akbar123", "welcome123",
  "iloveyou", "abc123456", "11111111", "123123123", "qwertyuiop",
]);

const strongPassword = z
  .string()
  .min(10, "Password minimal 10 karakter")
  .max(128, "Password maksimal 128 karakter")
  .refine((value) => !COMMON_PASSWORDS.has(value.toLowerCase()), {
    message: "Password terlalu umum. Gunakan kombinasi kata, angka, dan simbol.",
  });

// Login sengaja tetap min 6 agar akun lama tidak terkunci.
export const loginSchema = z.object({
  email: z.email("Email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export const registerSchema = z.object({
  fullName: z.string().min(2, "Nama minimal 2 karakter"),
  email: z.email("Email tidak valid"),
  phone: z
    .string()
    .min(9, "Nomor HP minimal 9 digit")
    .max(16, "Nomor HP terlalu panjang")
    .regex(/^[0-9+\-\s]+$/, "Nomor HP tidak valid"),
  password: strongPassword,
});

export const profileSchema = z.object({
  fullName: z.string().min(2, "Nama minimal 2 karakter"),
  phone: z
    .string()
    .min(9, "Nomor HP minimal 9 digit")
    .regex(/^[0-9+\-\s]+$/, "Nomor HP tidak valid"),
});

export const passwordSchema = z
  .object({
    currentPassword: z.string().min(6, "Password saat ini tidak valid"),
    newPassword: strongPassword,
    confirmPassword: z.string().min(10, "Konfirmasi password minimal 10 karakter"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });

export const csSchema = z.object({
  name: z
    .string()
    .min(2, "Nama minimal 2 karakter")
    .max(100, "Nama maksimal 100 karakter"),
  email: z.email("Email tidak valid").max(254, "Email terlalu panjang"),
  subject: z
    .string()
    .max(150, "Subjek maksimal 150 karakter")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .max(20, "Nomor HP terlalu panjang")
    .regex(/^[0-9+\-\s]*$/, "Nomor HP tidak valid")
    .optional()
    .or(z.literal("")),
  message: z
    .string()
    .min(10, "Pesan minimal 10 karakter")
    .max(2000, "Pesan maksimal 2000 karakter"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
export type CsInput = z.infer<typeof csSchema>;
