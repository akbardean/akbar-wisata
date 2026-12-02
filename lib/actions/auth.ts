"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthSession } from "@/lib/auth";
import { normalizePhone } from "@/lib/otp";
import { logSecurityEvent } from "@/lib/security/audit";
import { allowAction } from "@/lib/security/rate-limit";
import { safeInternalPath } from "@/lib/utils";
import {
  loginSchema,
  passwordSchema,
  profileSchema,
  registerSchema,
} from "@/lib/validations/auth";

export interface ActionState {
  error?: string;
  success?: string;
}

function safeRedirect(target: FormDataEntryValue | null): string {
  return safeInternalPath(typeof target === "string" ? target : null);
}

/** Arahkan ke verifikasi telepon bila nomor belum terverifikasi. */
async function redirectSetelahMasuk(target: string): Promise<never> {
  const supabase = await createClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("phone_verified_at")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile?.phone_verified_at) {
        redirect(
          `/verifikasi-telepon?redirect=${encodeURIComponent(target)}`,
        );
      }
    }
  }
  redirect(target);
}

export async function signIn(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  if (!(await allowAction("login"))) {
    return { error: "Terlalu banyak percobaan masuk. Coba lagi nanti." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi. Isi file .env.local." };
  }

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    await logSecurityEvent({
      eventType: "login_failed",
      severity: "warning",
      detail: { reason: "invalid_credentials" },
    });
    return { error: "Email atau password salah." };
  }

  revalidatePath("/", "layout");
  return redirectSetelahMasuk(safeRedirect(formData.get("redirectTo")));
}

export async function signUp(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  if (!(await allowAction("register"))) {
    return { error: "Terlalu banyak pendaftaran. Coba lagi nanti." };
  }

  let phoneE164: string;
  try {
    phoneE164 = normalizePhone(parsed.data.phone);
  } catch {
    return { error: "Nomor telepon Indonesia tidak valid." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi. Isi file .env.local." };
  }

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone: phoneE164,
      },
    },
  });

  if (error) {
    await logSecurityEvent({
      eventType: "register_failed",
      severity: "warning",
      detail: { reason: "signup_rejected" },
    });
    if (error.message.toLowerCase().includes("already")) {
      return { error: "Email sudah terdaftar. Silakan masuk." };
    }
    return { error: error.message };
  }

  if (!data.session) {
    redirect("/login?verifikasi=1");
  }

  revalidatePath("/", "layout");
  return redirectSetelahMasuk(safeRedirect(formData.get("redirectTo")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateProfile(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi." };
  }

  const user = await getAuthSession();
  if (!user) return { error: "Anda belum masuk." };

  let phoneE164: string;
  try {
    phoneE164 = normalizePhone(parsed.data.phone);
  } catch {
    return { error: "Nomor telepon Indonesia tidak valid." };
  }

  let avatarUrl: string | undefined;
  const avatar = formData.get("avatar");
  if (avatar instanceof File && avatar.size > 0) {
    const ext = avatar.name.split(".").pop() ?? "jpg";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, avatar, { upsert: true, contentType: avatar.type });
    if (uploadError) {
      return { error: `Gagal mengunggah foto: ${uploadError.message}` };
    }
    const { data: publicUrl } = supabase.storage
      .from("avatars")
      .getPublicUrl(path);
    avatarUrl = publicUrl.publicUrl;
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: phoneE164,
      ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return {
    success:
      "Profil berhasil diperbarui. Jika nomor telepon diubah, lakukan verifikasi ulang.",
  };
}

export async function changePassword(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = passwordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  }

  const supabase = await createClient();
  if (!supabase) return { error: "Supabase belum dikonfigurasi." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return { error: "Anda belum masuk." };

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });
  if (verifyError) return { error: "Password saat ini salah." };

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });
  if (error) return { error: error.message };

  return { success: "Password berhasil diubah." };
}
