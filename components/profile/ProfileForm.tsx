"use client";

import { useActionState } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { updateProfile, changePassword, type ActionState } from "@/lib/actions/auth";
import type { Profile } from "@/types";

export function ProfileForm({ profile, email }: { profile: Profile | null; email: string | null }) {
  const [profileState, profileAction, profilePending] = useActionState<ActionState, FormData>(updateProfile, {});
  const [pwState, pwAction, pwPending] = useActionState<ActionState, FormData>(changePassword, {});

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form action={profileAction} className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Data Profil</h2>
          <p className="text-sm text-slate-500">Perbarui informasi pribadi Anda.</p>
        </div>
        {profileState.error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {profileState.error}
          </div>
        )}
        {profileState.success && (
          <div className="flex items-start gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {profileState.success}
          </div>
        )}
        <Input
          label="Nama Lengkap"
          name="fullName"
          defaultValue={profile?.full_name ?? ""}
          placeholder="Nama lengkap"
          required
        />
        <Input
          label="Email"
          name="email"
          type="email"
          defaultValue={email ?? ""}
          disabled
        />
        <Input
          label="Nomor HP (format +62)"
          name="phone"
          type="tel"
          defaultValue={profile?.phone ?? ""}
          placeholder="+628xxxxxxxxxx"
          required
        />
        <p className="text-xs text-slate-500">
          Mengubah nomor telepon akan mereset status verifikasi. Anda harus
          memverifikasi nomor baru sebelum melakukan pemesanan.
        </p>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Foto Profil
          </label>
          <input
            type="file"
            name="avatar"
            accept="image/*"
            className="mt-1.5 block w-full text-sm text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary hover:file:bg-primary-100"
          />
        </div>
        <Button type="submit" loading={profilePending}>
          Simpan Perubahan
        </Button>
      </form>

      <form action={pwAction} className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Ganti Password</h2>
          <p className="text-sm text-slate-500">
            Gunakan password yang kuat dan mudah diingat.
          </p>
        </div>
        {pwState.error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {pwState.error}
          </div>
        )}
        {pwState.success && (
          <div className="flex items-start gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {pwState.success}
          </div>
        )}
        <Input
          label="Password Saat Ini"
          name="currentPassword"
          type="password"
          required
        />
        <Input label="Password Baru" name="newPassword" type="password" required />
        <Input
          label="Konfirmasi Password Baru"
          name="confirmPassword"
          type="password"
          required
        />
        <Button type="submit" loading={pwPending} variant="outline">
          Ubah Password
        </Button>
      </form>
    </div>
  );
}
