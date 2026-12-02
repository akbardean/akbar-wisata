"use client";

import * as React from "react";
import { CheckCircle2, Tag, X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { previewDiscount } from "@/lib/actions/booking";
import { formatRupiah } from "@/lib/utils";

export interface AppliedPromo {
  code: string;
  discountAmount: number;
  finalPrice: number;
}

export function PromoCodeInput({
  type,
  amount,
  onApply,
}: {
  type: "bus" | "hotel" | "tour";
  amount: number;
  onApply: (promo: AppliedPromo | null) => void;
}) {
  const [code, setCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [applied, setApplied] = React.useState<AppliedPromo | null>(null);

  function reset() {
    setApplied(null);
    setError(null);
    onApply(null);
  }

  async function apply() {
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Masukkan kode promo terlebih dahulu.");
      return;
    }
    if (amount <= 0) {
      setError("Selesaikan pilihan Anda sebelum memakai promo.");
      return;
    }
    setLoading(true);
    setError(null);
    const result = await previewDiscount({ code: trimmed, type, amount });
    setLoading(false);

    if (!result.valid) {
      setApplied(null);
      onApply(null);
      setError(result.message ?? "Kode promo tidak valid.");
      return;
    }

    const promo: AppliedPromo = {
      code: trimmed.toUpperCase(),
      discountAmount: result.discount_amount ?? 0,
      finalPrice: result.final_price ?? amount,
    };
    setApplied(promo);
    onApply(promo);
  }

  if (applied) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-xl bg-primary-50 px-3 py-2.5 text-sm">
          <span className="flex items-center gap-2 font-semibold text-primary-800">
            <CheckCircle2 className="h-4 w-4" />
            {applied.code}
          </span>
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-red-600"
          >
            <X className="h-3.5 w-3.5" /> Hapus
          </button>
        </div>
        <p className="text-xs text-primary-700">
          Hemat {formatRupiah(applied.discountAmount)}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          icon={Tag}
          placeholder="Kode promo"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              apply();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={apply}
          loading={loading}
          className="shrink-0"
        >
          Terapkan
        </Button>
      </div>
      {error && <p className="text-xs font-medium text-red-500">{error}</p>}
    </div>
  );
}
