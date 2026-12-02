"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Phone,
  RefreshCw,
} from "lucide-react";
import { Badge, Button, useToast } from "@/components/ui";
import { requestOtp, verifyOtp } from "@/lib/actions/phone-verification";
import { cn, maskPhone, safeInternalPath } from "@/lib/utils";

const KODE_LENGTH = 6;

interface PhoneVerificationProps {
  /** Path internal tujuan setelah verifikasi berhasil (default: "/"). */
  redirectTo?: string;
  /** Nomor yang sudah tersimpan di profil (tanpa/ dengan +62). */
  initialPhone?: string | null;
  /** Tampilan ringkas untuk banner di form pemesanan/profil. */
  compact?: boolean;
  /** Navigasi otomatis setelah sukses (matikan bila dipakai inline). */
  autoRedirect?: boolean;
  onVerified?: () => void;
}

function phoneForServer(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("62") ? `+${digits}` : `+62${digits}`;
}

export function PhoneVerification({
  redirectTo = "/",
  initialPhone,
  compact = false,
  autoRedirect = true,
  onVerified,
}: PhoneVerificationProps) {
  const router = useRouter();
  const { toast } = useToast();
  const target = React.useMemo(() => safeInternalPath(redirectTo), [redirectTo]);

  const [step, setStep] = React.useState<"phone" | "code" | "done">("phone");
  const [phone, setPhone] = React.useState(() => {
    const digits = (initialPhone ?? "").replace(/\D/g, "");
    return digits.startsWith("62") ? digits.slice(2) : digits;
  });
  const [digits, setDigits] = React.useState<string[]>(
    Array(KODE_LENGTH).fill(""),
  );
  const [cooldown, setCooldown] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputs = React.useRef<Array<HTMLInputElement | null>>([]);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  React.useEffect(() => {
    if (step === "code") inputs.current[0]?.focus();
  }, [step]);

  function setDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    setError(null);
    if (digit && index < KODE_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!text) return;
    event.preventDefault();
    const next = Array(KODE_LENGTH).fill("");
    text.slice(0, KODE_LENGTH).split("").forEach((d, i) => (next[i] = d));
    setDigits(next);
    setError(null);
    inputs.current[Math.min(text.length, KODE_LENGTH - 1)]?.focus();
  }

  function handleKeyDown(
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      void verifikasiKode();
      return;
    }
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  }

  async function kirimKode() {
    setError(null);
    setLoading(true);
    try {
      const result = await requestOtp({ phone: phoneForServer(phone) });
      if (!result.ok) {
        setError(result.message);
        toast({
          title: "Gagal mengirim kode",
          description: result.message,
          variant: "error",
        });
        return;
      }
      setDigits(Array(KODE_LENGTH).fill(""));
      setStep("code");
      setCooldown(60);
      toast({
        title: "Kode dikirim",
        description: result.message,
        variant: "success",
      });
    } finally {
      setLoading(false);
    }
  }

  async function verifikasiKode() {
    setError(null);
    const code = digits.join("");
    if (code.length !== KODE_LENGTH) {
      setError("Masukkan 6 digit kode OTP.");
      return;
    }
    setLoading(true);
    try {
      const result = await verifyOtp({ code });
      if (!result.ok) {
        setError(result.message);
        toast({
          title: "Verifikasi gagal",
          description: result.message,
          variant: "error",
        });
        return;
      }
      setStep("done");
      toast({
        title: "Nomor terverifikasi",
        description: result.message,
        variant: "success",
      });
      onVerified?.();
      router.refresh();
      if (autoRedirect) router.push(target);
    } finally {
      setLoading(false);
    }
  }

  function gantiNomor() {
    setStep("phone");
    setDigits(Array(KODE_LENGTH).fill(""));
    setError(null);
  }

  return (
    <section
      className={cn(
        "rounded-2xl border border-primary-100 bg-primary-50/50 shadow-sm",
        compact ? "p-4" : "p-5 sm:p-6",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-primary-900">
          <Phone className="h-4 w-4" /> Verifikasi Nomor Telepon
        </h2>
        {step !== "done" && <Badge variant="warning">Wajib</Badge>}
        {step === "done" && <Badge variant="success">Terverifikasi</Badge>}
      </div>

      {step === "done" ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-white p-3 text-sm text-primary-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Nomor telepon berhasil diverifikasi.</p>
            <p className="text-xs text-slate-500">
              {maskPhone(phoneForServer(phone))} siap dipakai untuk pemesanan.
            </p>
            {autoRedirect && (
              <Link
                href={target}
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-700"
              >
                Lanjutkan <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      ) : step === "phone" ? (
        <div className="mt-3 space-y-3">
          {!compact && (
            <p className="text-sm text-slate-600">
              Masukkan nomor WhatsApp/SMS Indonesia Anda. Kode OTP berlaku 5
              menit dan hanya dikirim ke nomor ini.
            </p>
          )}
          <div className="flex max-w-sm items-center overflow-hidden rounded-xl border border-slate-200 bg-white transition focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/30">
            <span className="border-r border-slate-200 bg-primary-50 px-3 py-3 text-sm font-semibold text-primary-800">
              +62
            </span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-label="Nomor telepon"
              placeholder="81234567890"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, ""));
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  void kirimKode();
                }
              }}
              className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
              required
            />
          </div>
          {error && (
            <p className="flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              loading={loading}
              disabled={!phone}
              onClick={() => void kirimKode()}
            >
              Kirim Kode
            </Button>
            {!autoRedirect && (
              <Link
                href={`/verifikasi-telepon?redirect=${encodeURIComponent(target)}`}
                className="text-xs font-semibold text-primary hover:text-primary-700"
              >
                Buka halaman verifikasi
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600">
            Masukkan 6 digit kode yang dikirim ke {maskPhone(phoneForServer(phone))}.
          </p>
          <div className="flex flex-wrap gap-2">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(node) => {
                  inputs.current[index] = node;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                aria-label={`Digit kode OTP ke-${index + 1}`}
                maxLength={KODE_LENGTH}
                value={digit}
                onChange={(e) => setDigit(index, e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className="h-12 w-11 rounded-xl border border-slate-200 bg-white text-center text-lg font-bold text-primary-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 sm:w-12"
              />
            ))}
          </div>
          {error && (
            <p className="flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              loading={loading}
              onClick={() => void verifikasiKode()}
            >
              Verifikasi
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={cooldown > 0 || loading}
              onClick={() => void kirimKode()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {cooldown > 0 ? `Kirim Ulang (${cooldown}s)` : "Kirim Ulang"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={gantiNomor}
              disabled={loading}
            >
              Ganti Nomor
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
