"use client";

import { useActionState, useCallback, useMemo, useState } from "react";
import { AlertCircle, CalendarDays, Info, MapPin, Users } from "lucide-react";
import { Badge, Button, DatePicker, Input } from "@/components/ui";
import { createBooking } from "@/lib/actions/booking";
import {
  PromoCodeInput,
  type AppliedPromo,
} from "@/components/booking/PromoCodeInput";
import { PickupPointForm } from "@/components/tour/PickupPointForm";
import { TermsAgreement } from "@/components/booking/TermsAgreement";
import { PhoneVerification } from "@/components/auth/PhoneVerification";
import {
  EMPTY_PICKUP,
  type PickupPointValues,
} from "@/lib/validations/booking";
import type { ActionState } from "@/lib/actions/auth";
import { formatJadwalJemput, formatRupiah } from "@/lib/utils";
import { useToday } from "@/hooks/useToday";
import type { TourPackage } from "@/types";

function quickPointsFromItinerary(tour: TourPackage): string[] {
  const items = Array.isArray(tour.itinerary) ? tour.itinerary : [];
  const out: string[] = [];
  for (const raw of items) {
    const item = raw as { title?: unknown; description?: unknown };
    const texts = [item.title, item.description].filter(
      (t): t is string => typeof t === "string" && t !== "",
    );
    for (const text of texts) {
      for (const seg of text.split(/[,;.]/)) {
        const point = seg.trim();
        if (
          point.length >= 5 &&
          point.length <= 60 &&
          /jemput|titik kumpul|meeting point/i.test(point) &&
          !out.includes(point)
        ) {
          out.push(point);
        }
      }
    }
  }
  return out.slice(0, 3);
}

export function TourBookingForm({
  tour,
  phoneVerified = false,
  initialPhone = null,
  redirectTo = "/",
}: {
  tour: TourPackage;
  phoneVerified?: boolean;
  initialPhone?: string | null;
  redirectTo?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createBooking,
    {},
  );
  const [verified, setVerified] = useState(phoneVerified);
  const today = useToday();
  const [date, setDate] = useState("");
  const dateValue = date || today;
  const [participants, setParticipants] = useState(2);
  const [notes, setNotes] = useState("");
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [pickup, setPickup] = useState<PickupPointValues>(EMPTY_PICKUP);
  const [pickupValid, setPickupValid] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const handlePickupChange = useCallback(
    (values: PickupPointValues, valid: boolean) => {
      setPickup(values);
      setPickupValid(valid);
    },
    [],
  );

  const quickPoints = useMemo(() => quickPointsFromItinerary(tour), [tour]);

  const subtotal = tour.price * participants;
  const total = promo ? promo.finalPrice : subtotal;
  const canSubmit =
    Boolean(dateValue) &&
    participants >= 1 &&
    pickupValid &&
    acceptTerms &&
    verified;

  const payload = {
    type: "tour" as const,
    item_id: tour.id,
    start_date: dateValue,
    end_date: null,
    quantity: participants,
    promo_code: promo?.code ?? null,
    details: {
      tour_title: tour.title,
      destination: tour.destination,
      participants,
      notes,
      ...pickup,
      accept_terms: acceptTerms,
    },
  };

  return (
    <form action={formAction} className="grid gap-8 lg:grid-cols-3">
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />

      <div className="space-y-6 lg:col-span-2">
        {!verified && (
          <PhoneVerification
            compact
            autoRedirect={false}
            redirectTo={redirectTo}
            initialPhone={initialPhone}
            onVerified={() => setVerified(true)}
          />
        )}

        {state.error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {state.error}
          </div>
        )}

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <CalendarDays className="h-4 w-4 text-primary" /> Tanggal
            Keberangkatan
          </h2>
          <div className="mt-4 max-w-xs">
            <DatePicker
              value={dateValue}
              min={today}
              onChange={(e) => {
                setDate(e.target.value);
                setPromo(null);
              }}
              required
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Users className="h-4 w-4 text-primary" /> Jumlah Peserta
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Info className="h-3.5 w-3.5" /> Minimal 2 peserta untuk setiap
            paket.
          </p>
          <div className="mt-4 max-w-xs">
            <Input
              label="Jumlah Peserta"
              type="number"
              min={2}
              value={participants}
              onChange={(e) => {
                setParticipants(Math.max(1, Number(e.target.value) || 1));
                setPromo(null);
              }}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-primary" /> Titik Penjemputan
            <Badge variant="warning">Wajib</Badge>
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Tim driver akan menjemput Anda di titik ini sesuai jadwal paket.
          </p>
          <div className="mt-4">
            <PickupPointForm
              value={pickup}
              onChange={handlePickupChange}
              quickPoints={quickPoints}
              disabled={pending}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">
            Catatan Tambahan (opsional)
          </h2>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="Contoh: permintaan khusus, alergi makanan, dll."
            className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
          />
        </section>
      </div>

      <aside className="lg:col-span-1">
        <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Ringkasan Pesanan</h2>
          <div className="space-y-2 text-sm text-slate-600">
            <div className="flex justify-between gap-3">
              <span>Paket</span>
              <span className="text-right font-semibold text-slate-800">
                {tour.title}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Destinasi</span>
              <span className="font-semibold text-slate-800">
                {tour.destination}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Peserta</span>
              <span className="font-semibold text-slate-800">
                {participants} orang
              </span>
            </div>
            <div className="flex justify-between">
              <span>Harga / orang</span>
              <span className="font-semibold text-slate-800">
                {formatRupiah(tour.price)}
              </span>
            </div>
          </div>
          {pickup.pickup_time && (
            <p className="rounded-lg bg-primary-50 p-2.5 text-xs font-medium text-primary-800">
              Jemput: {formatJadwalJemput(dateValue, pickup.pickup_time)}
            </p>
          )}
          <PromoCodeInput
            key={subtotal}
            type="tour"
            amount={subtotal}
            onApply={setPromo}
          />
          {promo && (
            <div className="flex items-center justify-between text-sm text-primary-700">
              <span>Diskon ({promo.code})</span>
              <span className="font-semibold">
                -{formatRupiah(promo.discountAmount)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm text-slate-500">Total</span>
            <span className="text-xl font-bold text-primary">
              {formatRupiah(total)}
            </span>
          </div>
          {state.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {state.error}
            </div>
          )}

          <TermsAgreement
            checked={acceptTerms}
            onChange={setAcceptTerms}
            disabled={pending}
          />

          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={!canSubmit}
            className="w-full justify-center"
          >
            Buat Pesanan
          </Button>
          {!pickupValid && (
            <p className="text-center text-xs font-medium text-amber-600">
              Lengkapi titik penjemputan terlebih dahulu.
            </p>
          )}
          <p className="text-center text-xs text-slate-400">
            Tim kami akan menghubungi Anda untuk konfirmasi.
          </p>
        </div>
      </aside>
    </form>
  );
}
