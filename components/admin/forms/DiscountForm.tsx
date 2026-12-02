"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, Select, useToast } from "@/components/ui";
import { saveDiscount } from "@/lib/actions/admin/discounts";
import {
  discountSchema,
  type DiscountInput,
} from "@/lib/validations/admin";
import type { Discount } from "@/types";

const TYPE_OPTIONS = [
  { label: "Persen (%)", value: "percent" },
  { label: "Nominal (Rp)", value: "fixed" },
];

const APPLIES_OPTIONS = [
  { label: "Semua layanan", value: "all" },
  { label: "Bus", value: "bus" },
  { label: "Hotel", value: "hotel" },
  { label: "Paket Tour", value: "tour" },
];

const toNumberOrNull = (value: unknown): number | null => {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
};

const toDateInput = (value: string | null | undefined): string =>
  value ? value.slice(0, 10) : "";

export function DiscountForm({
  discount,
  onSuccess,
  onCancel,
}: {
  discount?: Discount | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DiscountInput>({
    resolver: zodResolver(discountSchema),
    defaultValues: {
      code: discount?.code ?? "",
      name: discount?.name ?? "",
      type: discount?.type ?? "percent",
      value: discount?.value ?? 0,
      applies_to: discount?.applies_to ?? "all",
      item_id: discount?.item_id ?? "",
      min_purchase: discount?.min_purchase ?? 0,
      max_discount: discount?.max_discount ?? null,
      start_date: toDateInput(discount?.start_date),
      end_date: toDateInput(discount?.end_date),
      quota: discount?.quota ?? null,
      is_active: discount?.is_active ?? true,
    },
  });

  const type = useWatch({ control, name: "type" });
  const appliesTo = useWatch({ control, name: "applies_to" });
  const isActive = useWatch({ control, name: "is_active" });

  async function submit(values: DiscountInput) {
    const result = await saveDiscount(values, discount?.id);
    if (result.error) {
      setError("root", { message: result.error });
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Tersimpan", variant: "success" });
    onSuccess();
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4">
      {errors.root?.message && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {errors.root.message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Nama Diskon"
          {...register("name")}
          error={errors.name?.message}
        />
        <Input
          label="Kode Promo (opsional)"
          placeholder="AKBAR2026"
          {...register("code")}
          error={errors.code?.message}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Select
          label="Jenis Diskon"
          options={TYPE_OPTIONS}
          {...register("type")}
          error={errors.type?.message}
        />
        <Input
          label={type === "percent" ? "Nilai (%)" : "Nilai (Rp)"}
          type="number"
          min={0}
          {...register("value", { valueAsNumber: true })}
          error={errors.value?.message}
        />
        <Select
          label="Berlaku Untuk"
          options={APPLIES_OPTIONS}
          {...register("applies_to")}
          error={errors.applies_to?.message}
        />
      </div>

      {appliesTo !== "all" && (
        <Input
          label="ID Item (opsional)"
          placeholder="Kosongkan untuk semua item jenis ini"
          {...register("item_id")}
          error={errors.item_id?.message}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          label="Minimal Belanja (Rp)"
          type="number"
          min={0}
          {...register("min_purchase", { valueAsNumber: true })}
          error={errors.min_purchase?.message}
        />
        <Input
          label="Maks. Diskon (Rp, opsional)"
          type="number"
          min={0}
          {...register("max_discount", { setValueAs: toNumberOrNull })}
          error={errors.max_discount?.message}
        />
        <Input
          label="Kuota (opsional)"
          type="number"
          min={0}
          {...register("quota", { setValueAs: toNumberOrNull })}
          error={errors.quota?.message}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Mulai (opsional)"
          type="date"
          {...register("start_date")}
          error={errors.start_date?.message}
        />
        <Input
          label="Berakhir (opsional)"
          type="date"
          {...register("end_date")}
          error={errors.end_date?.message}
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setValue("is_active", e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-500"
        />
        Diskon aktif
      </label>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Simpan
        </Button>
      </div>
    </form>
  );
}
