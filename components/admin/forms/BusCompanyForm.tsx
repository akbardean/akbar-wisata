"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, useToast } from "@/components/ui";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { saveBusCompany } from "@/lib/actions/admin/catalog";
import {
  busCompanySchema,
  type BusCompanyInput,
} from "@/lib/validations/admin";
import type { BusCompany } from "@/types";

const PHOTO_SLOTS = [0, 1, 2];

export function BusCompanyForm({
  company,
  onSuccess,
  onCancel,
}: {
  company?: BusCompany | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const [uploadingCount, setUploadingCount] = React.useState(0);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BusCompanyInput>({
    resolver: zodResolver(busCompanySchema),
    defaultValues: {
      name: company?.name ?? "",
      logo_url: company?.logo_url ?? "",
      photos: Array.from(
        { length: 3 },
        (_, index) => company?.photos?.[index] ?? "",
      ),
      is_active: company?.is_active ?? true,
    },
  });

  const logoUrl = useWatch({ control, name: "logo_url" }) ?? "";
  const photos = useWatch({ control, name: "photos" }) ?? [];
  const isActive = useWatch({ control, name: "is_active" });
  const uploading = uploadingCount > 0;

  function trackUpload(next: boolean) {
    setUploadingCount((count) => Math.max(0, count + (next ? 1 : -1)));
  }

  function setPhoto(index: number, url: string | null) {
    const next = Array.from(
      { length: 3 },
      (_, slot) => photos[slot] ?? "",
    );
    next[index] = url ?? "";
    setValue("photos", next, { shouldDirty: true });
  }

  async function submit(values: BusCompanyInput) {
    const result = await saveBusCompany(values, company?.id);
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

      <Input
        label="Nama Perusahaan (PO)"
        {...register("name")}
        error={errors.name?.message}
      />

      <ImageUploader
        label="Logo PO"
        folder="po"
        value={logoUrl || null}
        onChange={(url) => setValue("logo_url", url ?? "")}
        onUploadingChange={trackUpload}
      />

      <div className="space-y-2 rounded-xl border border-slate-200 p-4">
        <div>
          <p className="text-sm font-semibold text-slate-800">Foto Armada PO</p>
          <p className="text-xs text-slate-400">
            Maksimal 3 foto. Foto pertama dipakai sebagai gambar utama armada.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {PHOTO_SLOTS.map((index) => (
            <ImageUploader
              key={index}
              label={`Foto ${index + 1}`}
              folder="po"
              value={photos[index] || null}
              onChange={(url) => setPhoto(index, url)}
              onUploadingChange={trackUpload}
            />
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setValue("is_active", e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-500"
        />
        PO aktif
      </label>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={isSubmitting || uploading}>
          Simpan
        </Button>
      </div>
    </form>
  );
}
