"use client";

import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle } from "lucide-react";
import { Button, Input, Select, useToast } from "@/components/ui";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { TagListField } from "@/components/admin/fields";
import { saveBus } from "@/lib/actions/admin/catalog";
import { busSchema, type BusInput } from "@/lib/validations/admin";
import { BUS_CLASSES } from "@/lib/constants";
import type { Bus, BusCompany, BusTerminal } from "@/types";

function normalisasiKota(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Terminal utama kota dipakai sebagai default saat jadwal baru dibuat
 * atau saat kota asal/tujuan diubah. Pilihan manual admin tidak ditimpa
 * selama terminal yang dipilih masih berada di kota yang sama.
 */
function pakaiTerminalUtama(
  currentId: string | undefined,
  city: string,
  terminals: BusTerminal[],
): string | null {
  const kota = normalisasiKota(city);
  if (!kota) return null;

  const current = currentId
    ? terminals.find((terminal) => terminal.id === currentId)
    : null;
  if (current && normalisasiKota(current.city) === kota) return null;

  const primary = terminals.find(
    (terminal) =>
      terminal.is_active &&
      terminal.is_primary &&
      normalisasiKota(terminal.city) === kota,
  );
  return primary?.id ?? null;
}

export function BusForm({
  bus,
  companies,
  terminals,
  onSuccess,
  onCancel,
}: {
  bus?: Bus | null;
  companies: BusCompany[];
  terminals: BusTerminal[];
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const [uploading, setUploading] = React.useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BusInput>({
    resolver: zodResolver(busSchema),
    defaultValues: {
      name: bus?.name ?? "",
      class: bus?.class ?? BUS_CLASSES[0] ?? "Eksekutif",
      origin: bus?.origin ?? "",
      destination: bus?.destination ?? "",
      departure_time: bus?.departure_time?.slice(0, 5) ?? "06:00",
      arrival_time: bus?.arrival_time?.slice(0, 5) ?? "09:00",
      price: bus?.price ?? 0,
      total_seats: bus?.total_seats ?? 40,
      company_id: bus?.company_id ?? "",
      facilities: bus?.facilities ?? [],
      image_url: bus?.image_url ?? "",
      boarding_terminal_id: bus?.boarding_terminal_id ?? "",
      dropoff_terminal_id: bus?.dropoff_terminal_id ?? "",
      boarding_note: bus?.boarding_note ?? "",
      dropoff_note: bus?.dropoff_note ?? "",
      is_active: bus?.is_active ?? true,
    },
  });

  const facilities = useWatch({ control, name: "facilities" }) ?? [];
  const imageUrl = useWatch({ control, name: "image_url" }) ?? "";
  const isActive = useWatch({ control, name: "is_active" });
  const origin = useWatch({ control, name: "origin" }) ?? "";
  const destination = useWatch({ control, name: "destination" }) ?? "";

  const groupedTerminals = React.useMemo(() => {
    const map = new Map<string, BusTerminal[]>();
    for (const terminal of terminals) {
      if (!terminal.is_active) continue;
      const list = map.get(terminal.city) ?? [];
      list.push(terminal);
      map.set(terminal.city, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b, "id"))
      .map(([city, list]) => ({
        city,
        items: [...list].sort((a, b) => {
          if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
          return a.name.localeCompare(b.name, "id");
        }),
      }));
  }, [terminals]);

  React.useEffect(() => {
    const next = pakaiTerminalUtama(
      getValues("boarding_terminal_id"),
      origin,
      terminals,
    );
    if (next) setValue("boarding_terminal_id", next);
  }, [origin, terminals, setValue, getValues]);

  React.useEffect(() => {
    const next = pakaiTerminalUtama(
      getValues("dropoff_terminal_id"),
      destination,
      terminals,
    );
    if (next) setValue("dropoff_terminal_id", next);
  }, [destination, terminals, setValue, getValues]);

  async function submit(values: BusInput) {
    const result = await saveBus(values, bus?.id);
    if (result.error) {
      setError("root", { message: result.error });
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Tersimpan", variant: "success" });
    onSuccess();
  }

  function renderTerminalOptions() {
    return groupedTerminals.map((group) => (
      <optgroup key={group.city} label={group.city}>
        {group.items.map((terminal) => (
          <option key={terminal.id} value={terminal.id}>
            {terminal.name}
            {terminal.is_primary ? " (utama)" : ""}
          </option>
        ))}
      </optgroup>
    ));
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
          label="Nama Armada"
          {...register("name")}
          error={errors.name?.message}
        />
        <Select
          label="Kelas"
          options={BUS_CLASSES.map((c) => ({ label: c, value: c }))}
          {...register("class")}
          error={errors.class?.message}
        />
        <Input
          label="Kota Asal"
          {...register("origin")}
          error={errors.origin?.message}
        />
        <Input
          label="Kota Tujuan"
          {...register("destination")}
          error={errors.destination?.message}
        />
        <Input
          label="Jam Berangkat"
          type="time"
          {...register("departure_time")}
          error={errors.departure_time?.message}
        />
        <Input
          label="Jam Tiba"
          type="time"
          {...register("arrival_time")}
          error={errors.arrival_time?.message}
        />
        <Input
          label="Harga / kursi (Rp)"
          type="number"
          min={0}
          {...register("price", { valueAsNumber: true })}
          error={errors.price?.message}
        />
        <Input
          label="Jumlah Kursi"
          type="number"
          min={1}
          {...register("total_seats", { valueAsNumber: true })}
          error={errors.total_seats?.message}
        />
      </div>

      <Select
        label="Perusahaan (PO)"
        placeholder="Tanpa PO"
        options={companies.map((c) => ({ label: c.name, value: c.id }))}
        {...register("company_id")}
        error={errors.company_id?.message}
      />

      <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-800">
          Titik Naik &amp; Turun
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            <Controller
              control={control}
              name="boarding_terminal_id"
              render={({ field }) => (
                <Select
                  label="Terminal Naik"
                  placeholder="Pilih terminal naik"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  error={errors.boarding_terminal_id?.message}
                >
                  {renderTerminalOptions()}
                </Select>
              )}
            />
            <Input
              label="Catatan Naik (opsional)"
              placeholder="Contoh: Naik di agen Jl. ..."
              {...register("boarding_note")}
              error={errors.boarding_note?.message}
            />
          </div>

          <div className="space-y-3">
            <Controller
              control={control}
              name="dropoff_terminal_id"
              render={({ field }) => (
                <Select
                  label="Terminal Turun"
                  placeholder="Pilih terminal turun"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  error={errors.dropoff_terminal_id?.message}
                >
                  {renderTerminalOptions()}
                </Select>
              )}
            />
            <Input
              label="Catatan Turun (opsional)"
              placeholder="Contoh: Turun di terminal, bukan agen"
              {...register("dropoff_note")}
              error={errors.dropoff_note?.message}
            />
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Default mengikuti terminal utama kota asal dan tujuan. Ubah bila PO
          memakai agen/loket sendiri.
        </p>
      </fieldset>

      <TagListField
        label="Fasilitas"
        value={facilities}
        onChange={(next) => setValue("facilities", next)}
        placeholder="Contoh: AC, WiFi, Snack"
        error={errors.facilities?.message}
      />

      <ImageUploader
        label="Foto Bus"
        folder="bus"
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
        Jadwal bus aktif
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
