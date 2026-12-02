"use client";

import Link from "next/link";
import * as React from "react";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, LogIn } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { signIn, type ActionState } from "@/lib/actions/auth";

export function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo =
    searchParams.get("redirect") ??
    searchParams.get("redirectTo") ??
    "/";
  const terverifikasi = searchParams.get("verifikasi");
  const oauthError = searchParams.get("error");
  const [showPassword, setShowPassword] = React.useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    signIn,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      {terverifikasi && (
        <div className="flex items-start gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Akun berhasil dibuat. Silakan cek email untuk verifikasi lalu masuk.
        </div>
      )}
      {oauthError === "oauth" && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Login dengan Google gagal. Silakan coba lagi.
        </div>
      )}
      {state.error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.error}
        </div>
      )}

      <input type="hidden" name="redirectTo" value={redirectTo} />

      <Input
        label="Email"
        name="email"
        type="email"
        placeholder="nama@email.com"
        autoComplete="email"
        required
      />

      <div className="relative">
        <Input
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          placeholder="Masukkan password"
          autoComplete="current-password"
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
        {!pending && <LogIn className="h-4 w-4" />}
        Masuk
      </Button>

      <div className="flex items-center gap-3 text-xs text-slate-400">
        <div className="h-px flex-1 bg-slate-200" />
        <span>atau</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <GoogleButton label="Masuk dengan Google" redirectTo={redirectTo} />

      <p className="text-center text-sm text-slate-500">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-semibold text-primary hover:text-primary-dark"
        >
          Daftar sekarang
        </Link>
      </p>
    </form>
  );
}
