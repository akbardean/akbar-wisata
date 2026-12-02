"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, useToast } from "@/components/ui";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { saveDestination } from "@/lib/actions/admin/catalog";
import {
  destinationSchema,
  type DestinationInput,
} from "@/lib/validations/admin";
import type { Destination } from "@/types";

export function DestinationForm({
  destination,
  onSuccess,
  onCancel,
}: {
  destination?: Destination | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const [uploading, setUploading] = React.useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DestinationInput>({
    resolver: zodResolver(destinationSchema),
    defaultValues: {
      name: destination?.name ?? "",
      slug: destination?.slug ?? "",
      tagline: destination?.tagline ?? "",
      image_url: destination?.image_url ?? "",
      is_active: destination?.is_active ?? true,
    },
  });

  const imageUrl = useWatch({ control, name: "image_url" }) ?? "";
  const isActive = useWatch({ control, name: "is_active" });

  async function submit(values: DestinationInput) {
    const result = await saveDestination(values, destination?.id);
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
        label="Nama Destinasi"
        {...register("name")}
        error={errors.name?.message}
      />
      <Input
        label="Slug"
        placeholder="contoh: danau-toba"
        {...register("slug")}
        error={errors.slug?.message}
      />
      <Input
        label="Tagline"
        placeholder="Deskripsi singkat"
        {...register("tagline")}
        error={errors.tagline?.message}
      />

      <ImageUploader
        label="Gambar Destinasi"
        folder="destinasi"
        value={imageUrl || null}
        onChange={(url) => setValue("image_url", url ?? "")}
        onUploadingChange={setUploading}
      />

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setValue("is_active", e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary-500"
        />
        Aktifkan destinasi di situs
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
