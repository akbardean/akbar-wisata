"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPin, Pencil, Copy, Check } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { PickupPointForm, pickupMapsUrl } from "@/components/tour/PickupPointForm";
import {
  EMPTY_PICKUP,
  pickupPointSchema,
  type PickupPointValues,
} from "@/lib/validations/booking";
import { updateBookingPickup } from "@/lib/actions/booking";
import { formatJadwalJemput } from "@/lib/utils";
import type { ActionState } from "@/lib/actions/auth";

interface BookingPickup {
  pickup_address: string | null;
  pickup_city: string | null;
  pickup_notes: string | null;
  pickup_lat: number | string | null;
  pickup_lng: number | string | null;
  pickup_time: string | null;
}

interface PickupPointCardProps {
  bookingId: string;
  type: string;
  pickup: BookingPickup | null;
  startDate?: string | null;
  canEdit?: boolean;
}

function toFormValues(p: BookingPickup | null): PickupPointValues {
  if (!p) return EMPTY_PICKUP;
  const lat = p.pickup_lat == null ? "" : String(p.pickup_lat);
  const lng = p.pickup_lng == null ? "" : String(p.pickup_lng);
  return {
    pickup_city: p.pickup_city ?? "",
    pickup_address: p.pickup_address ?? "",
    pickup_notes: p.pickup_notes ?? "",
    pickup_lat: lat,
    pickup_lng: lng,
    pickup_time: p.pickup_time ?? "",
  };
}

function pickupline(p: BookingPickup | null): string | null {
  if (!p) return null;
  if (p.pickup_address && p.pickup_city) {
    return `${p.pickup_city} — ${p.pickup_address}`;
  }
  if (p.pickup_address) return p.pickup_address;
  if (p.pickup_city) return p.pickup_city;
  return null;
}

export function PickupPointCard({
  bookingId,
  type,
  pickup,
  startDate,
  canEdit = true,
}: PickupPointCardProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [result, setResult] = React.useState<ActionState>({});
  const [formKey, setFormKey] = React.useState(0);
  const initial = React.useMemo(() => toFormValues(pickup), [pickup]);
  const [current, setCurrent] = React.useState<PickupPointValues>(initial);
  const [currentValid, setCurrentValid] = React.useState(
    pickupPointSchema.safeParse(initial).success,
  );

  const line = pickupline(pickup);
  const jadwal = formatJadwalJemput(startDate ?? null, pickup?.pickup_time);
  const petaUrl = pickupMapsUrl(
    pickup?.pickup_lat,
    pickup?.pickup_lng,
    pickup?.pickup_address,
  );

  function bukaModal() {
    const fresh = toFormValues(pickup);
    setCurrent(fresh);
    setCurrentValid(pickupPointSchema.safeParse(fresh).success);
    setResult({});
    setFormKey((k) => k + 1);
    setOpen(true);
  }

  React.useEffect(() => {
    if (!(canEdit && type === "tour")) return;
    const handler = () => {
      if (open) return;
      const fresh = toFormValues(pickup);
      setCurrent(fresh);
      setCurrentValid(pickupPointSchema.safeParse(fresh).success);
      setResult({});
      setFormKey((k) => k + 1);
      setOpen(true);
    };
    window.addEventListener("open-pickup-edit", handler);
    return () => window.removeEventListener("open-pickup-edit", handler);
  }, [canEdit, type, pickup, open]);

  async function submit(formData: FormData) {
    setPending(true);
    try {
      const res = await updateBookingPickup({}, formData);
      setResult(res);
      if (res.success) {
        setOpen(false);
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  async function copyLine() {
    if (!line) return;
    try {
      await navigator.clipboard.writeText(line);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  }

  return (
    <div
      id="titik-penjemputan"
      className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-slate-900">
          <MapPin className="h-4 w-4 text-primary" /> Titik Penjemputan
        </h3>
        {type === "tour" && canEdit && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={bukaModal}
          >
            <Pencil className="h-3.5 w-3.5" /> {line ? "Ubah" : "Lengkapi"}
          </Button>
        )}
      </div>

      {line ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              {pickup?.pickup_city && (
                <p className="font-semibold text-slate-800">
                  {pickup.pickup_city}
                </p>
              )}
              {pickup?.pickup_address && (
                <p className="text-sm text-slate-600">{pickup.pickup_address}</p>
              )}
              {pickup?.pickup_notes && (
                <p className="text-xs text-slate-500">
                  Catatan: {pickup.pickup_notes}
                </p>
              )}
              {pickup?.pickup_time && (
                <p className="text-xs font-medium text-primary-800">
                  Jemput: {jadwal}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={copyLine}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Tersalin" : "Salin alamat"}
              </Button>
              {petaUrl && (
                <a href={petaUrl} target="_blank" rel="noopener noreferrer">
                  <Button type="button" size="sm" variant="outline">
                    Buka Maps
                  </Button>
                </a>
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-amber-600">
          Titik penjemputan belum dilengkapi.{" "}
          {canEdit && type === "tour"
            ? 'Klik "Lengkapi" untuk melanjutkan pembayaran.'
            : ""}
        </p>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Lengkapi titik penjemputan"
        description="Masukkan alamat, kota, dan pilih jam penjemputan."
        className="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="pickup-form"
              loading={pending}
              disabled={!currentValid || pending}
            >
              Simpan
            </Button>
          </div>
        }
      >
        <form id="pickup-form" action={submit} className="space-y-4">
          <input type="hidden" name="bookingId" value={bookingId} />
          <input
            type="hidden"
            name="payload"
            value={JSON.stringify(current)}
          />
          <PickupPointForm
            key={formKey}
            value={current}
            onChange={(v, ok) => {
              setCurrent(v);
              setCurrentValid(ok);
            }}
            disabled={pending}
          />
          {result.error && (
            <p className="text-sm font-medium text-red-500">{result.error}</p>
          )}
        </form>
      </Modal>
    </div>
  );
}
