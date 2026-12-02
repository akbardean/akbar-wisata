"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, useToast } from "@/components/ui";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { saveRoom } from "@/lib/actions/admin/catalog";
import { roomSchema, type RoomInput } from "@/lib/validations/admin";
import type { Room } from "@/types";

export function RoomForm({
  hotelId,
  room,
  onSuccess,
  onCancel,
}: {
  hotelId: string;
  room?: Room | null;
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
  } = useForm<RoomInput>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      hotel_id: room?.hotel_id ?? hotelId,
      name: room?.name ?? "",
      price_per_night: room?.price_per_night ?? 0,
      capacity: room?.capacity ?? 2,
      stock: room?.stock ?? 1,
      image_url: room?.image_url ?? "",
      is_active: room?.is_active ?? true,
    },
  });

  const imageUrl = useWatch({ control, name: "image_url" }) ?? "";
  const isActive = useWatch({ control, name: "is_active" });

  async function submit(values: RoomInput) {
    const result = await saveRoom({ ...values, hotel_id: hotelId }, room?.id);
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
        label="Nama Kamar"
        {...register("name")}
        error={errors.name?.message}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          label="Harga / malam (Rp)"
          type="number"
          min={0}
          {...register("price_per_night", { valueAsNumber: true })}
          error={errors.price_per_night?.message}
        />
        <Input
          label="Kapasitas"
          type="number"
          min={1}
          {...register("capacity", { valueAsNumber: true })}
          error={errors.capacity?.message}
        />
        <Input
          label="Stok"
          type="number"
          min={0}
          {...register("stock", { valueAsNumber: true })}
          error={errors.stock?.message}
        />
      </div>

      <ImageUploader
        label="Foto Kamar"
        folder="kamar"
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
        Kamar aktif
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
