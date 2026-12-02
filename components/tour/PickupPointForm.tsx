"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Clock,
  Crosshair,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
} from "lucide-react";
import { Badge, Input, Textarea } from "@/components/ui";
import { TOUR_PICKUP_TIMES, pickupTimeLabel } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  EMPTY_PICKUP,
  pickupPointSchema,
  type PickupPointValues,
} from "@/lib/validations/booking";

interface PickupPointFormProps {
  value?: PickupPointValues;
  onChange?: (values: PickupPointValues, valid: boolean) => void;
  quickPoints?: string[];
  disabled?: boolean;
  idPrefix?: string;
}

export function pickupMapsUrl(
  lat?: string | number | null,
  lng?: string | number | null,
  address?: string | null,
): string | null {
  const latText = lat === null || lat === undefined ? "" : String(lat);
  const lngText = lng === null || lng === undefined ? "" : String(lng);
  if (latText && lngText) {
    return `https://www.google.com/maps?q=${latText},${lngText}`;
  }
  if (address && address.trim().length >= 5) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
  }
  return null;
}

export function PickupPointForm({
  value,
  onChange,
  quickPoints = [],
  disabled = false,
  idPrefix = "pickup",
}: PickupPointFormProps) {
  const [geoStatus, setGeoStatus] = React.useState<
    "idle" | "loading" | "error"
  >("idle");

  const {
    register: rhfRegister,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<PickupPointValues>({
    resolver: zodResolver(pickupPointSchema),
    defaultValues: value ?? EMPTY_PICKUP,
    mode: "onChange",
  });

  const [latest, setLatest] = React.useState<PickupPointValues>(
    value ?? EMPTY_PICKUP,
  );

  const emit = React.useCallback(() => {
    const merged = { ...EMPTY_PICKUP, ...getValues() } as PickupPointValues;
    setLatest(merged);
    if (onChange) {
      const parsed = pickupPointSchema.safeParse(merged);
      onChange(parsed.success ? parsed.data : merged, parsed.success);
    }
  }, [getValues, onChange]);

  const registerField = React.useCallback(
    (name: keyof PickupPointValues) => {
      const field = rhfRegister(name);
      return {
        ...field,
        onChange: (
          event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
        ) => {
          field.onChange(event);
          emit();
        },
      };
    },
    [rhfRegister, emit],
  );

  const lat = latest.pickup_lat ?? "";
  const lng = latest.pickup_lng ?? "";
  const address = latest.pickup_address ?? "";
  const petaUrl = pickupMapsUrl(lat, lng, address);

  function ambilLokasi() {
    if (!("geolocation" in navigator)) {
      setGeoStatus("error");
      return;
    }
    setGeoStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue("pickup_lat", String(pos.coords.latitude.toFixed(6)), {
          shouldValidate: true,
        });
        setValue("pickup_lng", String(pos.coords.longitude.toFixed(6)), {
          shouldValidate: true,
        });
        emit();
        setGeoStatus("idle");
      },
      () => setGeoStatus("error"),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="space-y-4">
      {quickPoints.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-500">
            Titik jemput populer dari paket ini:
          </p>
          <div className="flex flex-wrap gap-2">
            {quickPoints.map((point) => (
              <button
                key={point}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setValue("pickup_address", point, { shouldValidate: true });
                  emit();
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {point}
              </button>
            ))}
          </div>
        </div>
      )}

      <Input
        id={`${idPrefix}-city`}
        label="Kota / Kecamatan (wajib)"
        placeholder="Contoh: Denpasar"
        autoComplete="address-level2"
        disabled={disabled}
        error={errors.pickup_city?.message}
        {...registerField("pickup_city")}
      />

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-slate-700">Jam penjemputan</p>
          <Badge variant="warning">Wajib</Badge>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {TOUR_PICKUP_TIMES.map((time) => {
            const selected = latest.pickup_time === time;
            return (
              <label
                key={time}
                className={cn(
                  "flex cursor-pointer flex-col gap-2 rounded-xl border p-3.5 text-left transition",
                  selected
                    ? "border-primary bg-primary-50 ring-2 ring-primary-500/20"
                    : "border-slate-200 bg-white hover:border-primary-300 hover:bg-primary-50/50",
                  disabled && "cursor-not-allowed opacity-60",
                )}
              >
                <input
                  type="radio"
                  value={time}
                  {...registerField("pickup_time")}
                  checked={selected}
                  disabled={disabled}
                  className="sr-only"
                />
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg",
                    selected
                      ? "bg-primary text-white"
                      : "bg-primary-50 text-primary",
                  )}
                >
                  <Clock className="h-4 w-4" />
                </span>
                <span
                  className={cn(
                    "text-sm font-semibold",
                    selected ? "text-primary-800" : "text-slate-700",
                  )}
                >
                  {pickupTimeLabel(time)}
                </span>
              </label>
            );
          })}
        </div>
        {errors.pickup_time?.message && (
          <p
            role="alert"
            className="flex items-center gap-1 text-xs font-medium text-red-500"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {errors.pickup_time.message}
          </p>
        )}
        <p className="flex items-start gap-1.5 text-xs text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Harap siap 10 menit sebelum jam penjemputan. Untuk jam 23.00
          penjemputan dilakukan malam hari.
        </p>
      </div>

      <div className="space-y-2">
        <Input
          id={`${idPrefix}-address`}
          label="Alamat lengkap titik jemput (wajib)"
          placeholder="Contoh: Hotel Sanur Beach, Jl. Danau Tamblingan No. 88"
          autoComplete="street-address"
          disabled={disabled}
          error={errors.pickup_address?.message}
          {...registerField("pickup_address")}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={ambilLokasi}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary transition hover:text-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {geoStatus === "loading" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Crosshair className="h-3.5 w-3.5" />
            )}
            Gunakan lokasi saya
          </button>
          {geoStatus === "error" && (
            <span className="text-xs text-red-500">
              Lokasi tidak dapat diambil. Isi alamat secara manual.
            </span>
          )}
          {petaUrl && (
            <a
              href={petaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Buka di Google Maps
            </a>
          )}
        </div>
        {(lat || lng) && (
          <p className="text-xs text-slate-400">
            Koordinat tersimpan: {lat || "-"}, {lng || "-"}
          </p>
        )}
      </div>

      <Textarea
        id={`${idPrefix}-notes`}
        label="Catatan untuk driver (opsional)"
        rows={3}
        placeholder="Contoh: penjemputan di lobi depan, 2 koper besar."
        disabled={disabled}
        error={errors.pickup_notes?.message}
        {...registerField("pickup_notes")}
      />

      <p className="flex items-start gap-1.5 text-xs text-slate-400">
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Titik penjemputan hanya dapat diubah sebelum pembayaran.
      </p>
    </div>
  );
}
