"use client";

import { useActionState, useCallback, useState } from "react";
import { AlertCircle, Armchair, CalendarDays, Info, Ticket } from "lucide-react";
import { Button, DatePicker, Input } from "@/components/ui";
import { createBooking } from "@/lib/actions/booking";
import {
  PromoCodeInput,
  type AppliedPromo,
} from "@/components/booking/PromoCodeInput";
import { BusSeatPicker } from "@/components/booking/BusSeatPicker";
import { TermsAgreement } from "@/components/booking/TermsAgreement";
import { PhoneVerification } from "@/components/auth/PhoneVerification";
import type { ActionState } from "@/lib/actions/auth";
import { formatRupiah } from "@/lib/utils";
import { useToday } from "@/hooks/useToday";
import type { Bus } from "@/types";

interface Passenger {
  name: string;
  phone: string;
}
export function BusBookingForm({
  bus,
  phoneVerified = false,
  initialPhone = null,
  redirectTo = "/",
}: {
  bus: Bus;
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
  const [selected, setSelected] = useState<string[]>([]);
  const [passengers, setPassengers] = useState<Record<string, Passenger>>({});
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [remaining, setRemaining] = useState(bus.total_seats);
  const [opened, setOpened] = useState(true);

  const handleAvailabilityChange = useCallback(
    (rem: number, isOpen: boolean) => {
      setRemaining(rem);
      setOpened(isOpen);
    },
    [],
  );

  const subtotal = bus.price * selected.length;
  const total = promo ? promo.finalPrice : subtotal;

  function toggleSeat(seat: string) {
    setPromo(null);
    setSelected((prev) => {
      if (prev.includes(seat)) {
        setPassengers((p) => {
          const next = { ...p };
          delete next[seat];
          return next;
        });
        return prev.filter((s) => s !== seat);
      }
      setPassengers((p) => ({ ...p, [seat]: p[seat] ?? { name: "", phone: "" } }));
      return [...prev, seat];
    });
  }

  function updatePassenger(seat: string, field: keyof Passenger, value: string) {
    setPassengers((prev) => ({
      ...prev,
      [seat]: { ...(prev[seat] ?? { name: "", phone: "" }), [field]: value },
    }));
  }

  const payload = {
    type: "bus" as const,
    item_id: bus.id,
    start_date: dateValue,
    end_date: null,
    quantity: selected.length,
    promo_code: promo?.code ?? null,
    details: {
      bus_name: bus.name,
      origin: bus.origin,
      destination: bus.destination,
      seats: selected,
      passengers: selected.map((seat) => passengers[seat] ?? { name: "", phone: "" }),
      accept_terms: acceptTerms,
    },
  };

  const canSubmit =
    selected.length > 0 &&
    selected.every(
      (seat) =>
        (passengers[seat]?.name?.trim().length ?? 0) >= 2 &&
        (passengers[seat]?.phone?.trim().length ?? 0) >= 9,
    ) &&
    Boolean(dateValue) &&
    acceptTerms &&
    verified &&
    opened &&
    selected.length <= remaining;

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
              name="tanggal"
              value={dateValue}
              min={today}
              onChange={(e) => {
                setDate(e.target.value);
                setPromo(null);
                setSelected([]);
                setPassengers({});
              }}
              required
            />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
            <Info className="h-3.5 w-3.5" /> Jadwal dan harga dikonfirmasi mitra
            sebelum pesanan terkonfirmasi.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Armchair className="h-4 w-4 text-primary" /> Pilih Kursi
          </h2>
          <BusSeatPicker
            busId={bus.id}
            travelDate={dateValue}
            totalSeats={bus.total_seats}
            selected={selected}
            onToggle={toggleSeat}
            onAvailabilityChange={handleAvailabilityChange}
          />
        </section>

        {selected.length > 0 && (
          <section className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Data Penumpang</h2>
            {selected
              .slice()
              .sort((a, b) => Number(a) - Number(b))
              .map((seat) => (
                <div
                  key={seat}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                >
                  <p className="mb-3 text-sm font-semibold text-primary">
                    Kursi {seat}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Nama lengkap"
                      value={passengers[seat]?.name ?? ""}
                      onChange={(e) =>
                        updatePassenger(seat, "name", e.target.value)
                      }
                    />
                    <Input
                      placeholder="Nomor HP"
                      value={passengers[seat]?.phone ?? ""}
                      onChange={(e) =>
                        updatePassenger(seat, "phone", e.target.value)
                      }
                    />
                  </div>
                </div>
              ))}
          </section>
        )}
      </div>

      <aside className="lg:col-span-1">
        <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Ringkasan Pesanan</h2>
          <div className="space-y-2 text-sm text-slate-600">
            <div className="flex justify-between">
              <span>Armada</span>
              <span className="font-semibold text-slate-800">{bus.name}</span>
            </div>
            <div className="flex justify-between">
              <span>Rute</span>
              <span className="font-semibold text-slate-800">
                {bus.origin} - {bus.destination}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Kursi</span>
              <span className="font-semibold text-slate-800">
                {selected.length > 0 ? selected.join(", ") : "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Harga / kursi</span>
              <span className="font-semibold text-slate-800">
                {formatRupiah(bus.price)}
              </span>
            </div>
            {opened && (
              <div className="flex justify-between">
                <span>Sisa kursi</span>
                <span className="font-semibold text-slate-800">{remaining}</span>
              </div>
            )}
          </div>

          <PromoCodeInput
            key={subtotal}
            type="bus"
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
            <Ticket className="h-4 w-4" /> Buat Pesanan
          </Button>
          <p className="text-center text-xs text-slate-400">
            Pesanan dibuat dengan status menunggu pembayaran.
          </p>
        </div>
      </aside>
    </form>
  );
}
