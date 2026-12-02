"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, Textarea, useToast } from "@/components/ui";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { ItineraryField, TagListField } from "@/components/admin/fields";
import { saveTour } from "@/lib/actions/admin/catalog";
import {
  tourSchema,
  type TourInput,
} from "@/lib/validations/admin";
import type { ItineraryItem, TourPackage } from "@/types";

function parseItinerary(value: TourPackage["itinerary"]): ItineraryItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const obj =
      item && typeof item === "object" && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : {};
    return {
      day: String(obj.day ?? ""),
      title: String(obj.title ?? ""),
      description: String(obj.description ?? ""),
    };
  });
}

export function TourForm({
  tour,
  destinations,
  onSuccess,
  onCancel,
}: {
  tour?: TourPackage | null;
  destinations: { id: string; name: string }[];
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
  } = useForm<TourInput>({
    resolver: zodResolver(tourSchema),
    defaultValues: {
      slug: tour?.slug ?? "",
      title: tour?.title ?? "",
      destination: tour?.destination ?? "",
      duration: tour?.duration ?? "",
      price: tour?.price ?? 0,
      description: tour?.description ?? "",
      itinerary: parseItinerary(tour?.itinerary ?? null),
      includes: Array.isArray(tour?.includes) ? tour?.includes : [],
      excludes: Array.isArray(tour?.excludes) ? tour?.excludes : [],
      image_url: tour?.image_url ?? "",
      is_active: tour?.is_active ?? true,
    },
  });

  const itinerary = useWatch({ control, name: "itinerary" }) ?? [];
  const includes = useWatch({ control, name: "includes" }) ?? [];
  const excludes = useWatch({ control, name: "excludes" }) ?? [];
  const imageUrl = useWatch({ control, name: "image_url" }) ?? "";
  const isActive = useWatch({ control, name: "is_active" });

  async function submit(values: TourInput) {
    const result = await saveTour(values, tour?.id);
    if (result.error) {
      setError("root", { message: result.error });
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Tersimpan", variant: "success" });
    onSuccess();
  }

  const destinationOptions = React.useMemo(() => {
    const options = destinations.map((d) => d.name);
    if (tour?.destination && !options.includes(tour.destination)) {
      options.unshift(tour.destination);
    }
    return options;
  }, [destinations, tour]);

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
          label="Judul Paket"
          {...register("title")}
          error={errors.title?.message}
        />
        <Input
          label="Slug"
          placeholder="bali-paradise-4d3n"
          {...register("slug")}
          error={errors.slug?.message}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Destinasi
          </label>
          <input
            list="tour-destinations"
            {...register("destination")}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
          />
          <datalist id="tour-destinations">
            {destinationOptions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {errors.destination?.message && (
            <p className="mt-1 text-xs font-medium text-red-500">
              {errors.destination.message}
            </p>
          )}
        </div>
        <Input
          label="Durasi"
          placeholder="4 Hari 3 Malam"
          {...register("duration")}
          error={errors.duration?.message}
        />
        <Input
          label="Harga / orang (Rp)"
          type="number"
          min={0}
          {...register("price", { valueAsNumber: true })}
          error={errors.price?.message}
        />
      </div>

      <Textarea
        label="Deskripsi"
        {...register("description")}
        error={errors.description?.message}
      />

      <ItineraryField
        value={itinerary}
        onChange={(next) => setValue("itinerary", next)}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <TagListField
          label="Termasuk (include)"
          value={includes}
          onChange={(next) => setValue("includes", next)}
          placeholder="Contoh: Hotel 3 malam"
        />
        <TagListField
          label="Tidak termasuk (exclude)"
          value={excludes}
          onChange={(next) => setValue("excludes", next)}
          placeholder="Contoh: Tiket pesawat"
        />
      </div>

      <ImageUploader
        label="Foto Utama"
        folder="tour"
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
        Paket tour aktif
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
