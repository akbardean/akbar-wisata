"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  termsAgreementSchema,
  type TermsAgreementValues,
} from "@/lib/validations/booking";

interface TermsAgreementProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Nama field harus sama dengan kunci di `payload.details` dan RPC. */
  name?: keyof TermsAgreementValues;
  disabled?: boolean;
}

/**
 * Checkbox persetujuan Syarat & Ketentuan + Kebijakan Pembatalan.
 * Wajib dicentang sebelum checkout; divalidasi ulang di server.
 * Validasi client memakai react-hook-form + zod.
 */
export function TermsAgreement({
  checked,
  onChange,
  name = "accept_terms",
  disabled = false,
}: TermsAgreementProps) {
  const [touched, setTouched] = useState(false);
  const {
    control,
    formState: { errors },
  } = useForm<TermsAgreementValues>({
    resolver: zodResolver(termsAgreementSchema),
    defaultValues: { accept_terms: false },
    mode: "onChange",
  });

  const errorMessage = errors.accept_terms?.message;

  return (
    <div className="space-y-1">
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <label
            className={`flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 ${
              disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"
            }`}
          >
            <input
              type="checkbox"
              name={field.name}
              checked={checked}
              disabled={disabled}
              aria-invalid={Boolean(touched && errorMessage)}
              aria-describedby="terms-agreement-error"
              onChange={(event) => {
                const next = event.target.checked;
                field.onChange(next);
                onChange(next);
                setTouched(true);
              }}
              onBlur={() => {
                field.onBlur();
                setTouched(true);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary accent-[var(--color-primary)] focus:ring-primary"
            />
            <span>
              Saya telah membaca dan menyetujui{" "}
              <Link
                href="/syarat-ketentuan"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline"
              >
                Syarat &amp; Ketentuan
              </Link>{" "}
              serta{" "}
              <Link
                href="/kebijakan-pembatalan"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline"
              >
                Kebijakan Pembatalan
              </Link>
              .
            </span>
          </label>
        )}
      />
      {touched && !checked && (
        <p id="terms-agreement-error" className="text-xs text-red-600">
          {errorMessage ??
            "Anda harus menyetujui Syarat & Ketentuan dan Kebijakan Pembatalan."}
        </p>
      )}
    </div>
  );
}
