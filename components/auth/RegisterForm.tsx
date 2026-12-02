"use client";

import Link from "next/link";
import * as React from "react";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, UserPlus } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { signUp, type ActionState } from "@/lib/actions/auth";

export function RegisterForm() {
  const searchParams = useSearchParams();
  const redirectTo =
    searchParams.get("redirect") ??
    searchParams.get("redirectTo") ??
    "/";
  const [showPassword, setShowPassword] = React.useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    signUp,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.error}
        </div>
      )}

      <input type="hidden" name="redirectTo" value={redirectTo} />

      <Input
        label="Nama Lengkap"
        name="fullName"
        placeholder="Nama lengkap Anda"
        autoComplete="name"
        required
      />

      <Input
        label="Email"
        name="email"
        type="email"
        placeholder="nama@email.com"
        autoComplete="email"
        required
      />

      <Input
        label="Nomor HP"
        name="phone"
        type="tel"
        placeholder="08xxxxxxxxxx"
        autoComplete="tel"
        required
      />

      <div className="relative">
        <Input
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          placeholder="Minimal 6 karakter"
          autoComplete="new-password"
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
          className="absolute right-3 top-9 text-slate-400 hover:text-slate-600"
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      <Button type="submit" size="lg" loading={pending} className="w-full">
        {!pending && <UserPlus className="h-4 w-4" />}
        Daftar
      </Button>

      <div className="flex items-center gap-3 text-xs text-slate-400">
        <div className="h-px flex-1 bg-slate-200" />
        <span>atau</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <GoogleButton label="Daftar dengan Google" redirectTo={redirectTo} />

      <p className="text-center text-sm text-slate-500">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary hover:text-primary-dark"
        >
          Masuk di sini
        </Link>
      </p>
    </form>
  );
}
