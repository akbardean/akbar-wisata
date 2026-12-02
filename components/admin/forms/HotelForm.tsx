"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, Select, Textarea, useToast } from "@/components/ui";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { TagListField } from "@/components/admin/fields";
import { saveHotel } from "@/lib/actions/admin/catalog";
import { hotelSchema, type HotelInput } from "@/lib/validations/admin";
import { KOTA_LIST } from "@/lib/constants";
import type { Hotel } from "@/types";

export function HotelForm({
  hotel,
  onSuccess,
  onCancel,
}: {
  hotel?: Hotel | null;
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
  } = useForm<HotelInput>({
    resolver: zodResolver(hotelSchema),
    defaultValues: {
      name: hotel?.name ?? "",
      city: hotel?.city ?? "",
      address: hotel?.address ?? "",
      description: hotel?.description ?? "",
      rating: hotel?.rating ?? 4.5,
      facilities: hotel?.facilities ?? [],
      image_url: hotel?.image_url ?? "",
      is_active: hotel?.is_active ?? true,
    },
  });

  const facilities = useWatch({ control, name: "facilities" }) ?? [];
  const imageUrl = useWatch({ control, name: "image_url" }) ?? "";
  const isActive = useWatch({ control, name: "is_active" });
  const cityOptions = React.useMemo(() => {
    const set = new Set<string>(KOTA_LIST);
    if (hotel?.city) set.add(hotel.city);
    return Array.from(set);
  }, [hotel]);

  async function submit(values: HotelInput) {
    const result = await saveHotel(values, hotel?.id);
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
        label="Nama Hotel"
        {...register("name")}
        error={errors.name?.message}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Kota"
          placeholder="Pilih kota"
          options={cityOptions.map((c) => ({ label: c, value: c }))}
          {...register("city")}
          error={errors.city?.message}
        />
        <Input
          label="Rating (0-5)"
          type="number"
          step="0.1"
          min={0}
          max={5}
          {...register("rating", { valueAsNumber: true })}
          error={errors.rating?.message}
        />
      </div>
      <Input
        label="Alamat"
        {...register("address")}
        error={errors.address?.message}
      />
      <Textarea
        label="Deskripsi"
        {...register("description")}
        error={errors.description?.message}
      />

      <TagListField
        label="Fasilitas"
        value={facilities}
        onChange={(next) => setValue("facilities", next)}
        placeholder="Contoh: WiFi, Kolam Renang"
        error={errors.facilities?.message}
      />

      <ImageUploader
        label="Foto Hotel"
        folder="hotel"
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
        Hotel aktif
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
