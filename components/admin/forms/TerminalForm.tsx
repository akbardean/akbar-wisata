"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, Textarea, useToast } from "@/components/ui";
import { saveTerminal } from "@/lib/actions/admin/terminals";
import { terminalSchema, type TerminalInput } from "@/lib/validations/admin";
import type { BusTerminal } from "@/types";

export function TerminalForm({
  terminal,
  onSuccess,
  onCancel,
}: {
  terminal?: BusTerminal | null;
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
  } = useForm<TerminalInput>({
    resolver: zodResolver(terminalSchema),
    defaultValues: {
      city: terminal?.city ?? "",
      name: terminal?.name ?? "",
      address: terminal?.address ?? "",
      lat: terminal?.lat != null ? String(terminal.lat) : "",
      lng: terminal?.lng != null ? String(terminal.lng) : "",
      maps_url: terminal?.maps_url ?? "",
      notes: terminal?.notes ?? "",
      is_active: terminal?.is_active ?? true,
      is_primary: terminal?.is_primary ?? false,
    },
  });

  const isActive = useWatch({ control, name: "is_active" });
  const isPrimary = useWatch({ control, name: "is_primary" });

  async function submit(values: TerminalInput) {
    const result = await saveTerminal(values, terminal?.id);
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
          label="Kota"
          placeholder="Contoh: Jakarta"
          {...register("city")}
          error={errors.city?.message}
        />
        <Input
          label="Nama Terminal"
          placeholder="Contoh: Terminal Pulo Gebang"
          {...register("name")}
          error={errors.name?.message}
        />
      </div>

      <Input
        label="Alamat"
        placeholder="Alamat lengkap terminal"
        {...register("address")}
        error={errors.address?.message}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Latitude (opsional)"
          placeholder="-6.123456"
          inputMode="decimal"
          {...register("lat")}
          error={errors.lat?.message}
        />
        <Input
          label="Longitude (opsional)"
          placeholder="106.123456"
          inputMode="decimal"
          {...register("lng")}
          error={errors.lng?.message}
        />
      </div>

      <Input
        label="URL Google Maps (opsional)"
        placeholder="https://www.google.com/maps/search/?api=1&query=..."
        {...register("maps_url")}
        error={errors.maps_url?.message}
      />

      <Textarea
        label="Catatan"
        rows={3}
        placeholder="Contoh: Verifikasi nama dan alamat sebelum rilis"
        {...register("notes")}
        error={errors.notes?.message}
      />

      <div className="space-y-2 rounded-xl bg-slate-50 p-3">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => {
              setValue("is_active", e.target.checked);
              if (!e.target.checked) setValue("is_primary", false);
            }}
            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-500"
          />
          Terminal aktif
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isPrimary}
            disabled={!isActive}
            onChange={(e) => setValue("is_primary", e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-500 disabled:opacity-50"
          />
          Jadikan terminal utama kota ini
        </label>
        <p className="text-xs text-slate-400">
          Terminal utama dipakai sebagai default titik naik/turun saat jadwal
          bus belum memilih terminal.
        </p>
      </div>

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
