"use client";

import Image from "next/image";
import { useActionState, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BedDouble,
  CalendarDays,
  Info,
  Users,
} from "lucide-react";
import { Button, DatePicker, Input, Spinner } from "@/components/ui";
import { createBooking } from "@/lib/actions/booking";
import {
  PromoCodeInput,
  type AppliedPromo,
} from "@/components/booking/PromoCodeInput";
import { TermsAgreement } from "@/components/booking/TermsAgreement";
import { PhoneVerification } from "@/components/auth/PhoneVerification";
import type { ActionState } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/client";
import { cn, formatRupiah, hitungMalam } from "@/lib/utils";
import { useToday } from "@/hooks/useToday";
import type { Hotel, HotelBookingDetails, Room, RoomAvailability } from "@/types";

function nextDay(value: string): string {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  const next = new Date(year, month - 1, day + 1);
  const mm = String(next.getMonth() + 1).padStart(2, "0");
  const dd = String(next.getDate()).padStart(2, "0");
  return `${next.getFullYear()}-${mm}-${dd}`;
}

export function HotelBookingForm({
  hotel,
  rooms,
  initialRoomId,
  phoneVerified = false,
  initialPhone = null,
  redirectTo = "/",
}: {
  hotel: Hotel;
  rooms: Room[];
  initialRoomId?: string;
  phoneVerified?: boolean;
  initialPhone?: string | null;
  redirectTo?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createBooking,
    {},
  );
  const [verified, setVerified] = useState(phoneVerified);

  const [roomId, setRoomId] = useState(
    initialRoomId && rooms.some((r) => r.id === initialRoomId)
      ? initialRoomId
      : (rooms[0]?.id ?? ""),
  );
  const today = useToday();
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const checkInValue = checkIn || today;
  const checkOutValue = checkOut || nextDay(checkInValue);
  const [roomCount, setRoomCount] = useState(1);
  const [guestCount, setGuestCount] = useState(1);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [availabilityState, setAvailabilityState] = useState<{
    key: string;
    value: RoomAvailability | null;
  } | null>(null);

  const room = useMemo(
    () => rooms.find((r) => r.id === roomId) ?? null,
    [rooms, roomId],
  );

  const nights = hitungMalam(checkInValue, checkOutValue);
  const availabilityKey = `${roomId}|${checkInValue}|${checkOutValue}`;
  const availability =
    nights > 0 && availabilityState && availabilityState.key === availabilityKey
      ? availabilityState.value
      : null;
  const loadingAvailability =
    Boolean(roomId) && nights > 0 && availabilityState?.key !== availabilityKey;

  useEffect(() => {
    if (!roomId || !checkInValue || !checkOutValue) return;
    if (hitungMalam(checkInValue, checkOutValue) <= 0) return;
    const supabase = createClient();
    if (!supabase) return;

    let cancelled = false;

    // setState hanya dipanggil setelah await (.then), bukan sinkron di body
    // effect, agar tidak memicu render berantai saat efek berjalan.
    void supabase
      .rpc("get_room_availability", {
        p_room_id: roomId,
        p_checkin: checkInValue,
        p_checkout: checkOutValue,
      })
      .then(({ data }) => {
        if (cancelled) return;
        setAvailabilityState({
          key: availabilityKey,
          value: (data ?? null) as RoomAvailability | null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [roomId, checkInValue, checkOutValue, availabilityKey]);

  const nightsAvailability = availability?.nights ?? [];
  const allOpened =
    nightsAvailability.length > 0 && nightsAvailability.every((n) => n.opened);
  const minRemaining = nightsAvailability.length
    ? Math.min(...nightsAvailability.map((n) => n.rooms_remaining))
    : (room?.stock ?? 0);
  const stockOk =
    nightsAvailability.length === 0
      ? true
      : allOpened && minRemaining >= roomCount;

  const subtotal = nightsAvailability.length
    ? nightsAvailability.reduce((sum, n) => sum + n.price * roomCount, 0)
    : (room?.price_per_night ?? 0) * roomCount * nights;
  const total = promo ? promo.finalPrice : subtotal;

  const canSubmit =
    Boolean(room) &&
    nights > 0 &&
    roomCount >= 1 &&
    guestCount >= 1 &&
    acceptTerms &&
    verified &&
    stockOk;

  const payload = {
    type: "hotel" as const,
    item_id: hotel.id,
    start_date: checkInValue,
    end_date: checkOutValue,
    quantity: roomCount,
    promo_code: promo?.code ?? null,
    details: {
      hotel_name: hotel.name,
      room_id: room?.id ?? "",
      room_name: room?.name ?? "",
      rooms: roomCount,
      room_count: roomCount,
      guest_count: guestCount,
      nights,
      accept_terms: acceptTerms,
    } satisfies HotelBookingDetails,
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
            <CalendarDays className="h-4 w-4 text-primary" /> Tanggal Menginap
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <DatePicker
              label="Check-in"
              value={checkInValue}
              min={today}
              onChange={(e) => {
                setCheckIn(e.target.value);
                setPromo(null);
              }}
              required
            />
            <DatePicker
              label="Check-out"
              value={checkOutValue}
              min={checkInValue}
              onChange={(e) => {
                setCheckOut(e.target.value);
                setPromo(null);
              }}
              required
            />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {nights > 0 ? `${nights} malam` : "Pilih tanggal yang valid"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
            <Info className="h-3.5 w-3.5" /> Jadwal dan harga dikonfirmasi mitra
            sebelum pesanan terkonfirmasi.
          </p>

          {loadingAvailability ? (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
              <Spinner className="h-3 w-3" /> Memeriksa ketersediaan kamar…
            </p>
          ) : nightsAvailability.length > 0 ? (
            !allOpened ? (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                Sebagian tanggal menginap belum dibuka. Silakan pilih tanggal
                lain.
              </p>
            ) : (
              <p
                className={cn(
                  "mt-3 text-xs font-semibold",
                  minRemaining <= 0 ? "text-red-600" : "text-primary",
                )}
              >
                Sisa kamar terbatas antar malam: {Math.max(minRemaining, 0)}
              </p>
            )
          ) : null}
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Users className="h-4 w-4 text-primary" /> Jumlah Kamar &amp; Tamu
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Input
              label="Jumlah Kamar"
              type="number"
              min={1}
              value={roomCount}
              onChange={(e) => {
                setRoomCount(Math.max(1, Number(e.target.value) || 1));
                setPromo(null);
              }}
            />
            <Input
              label="Jumlah Tamu"
              type="number"
              min={1}
              value={guestCount}
              onChange={(e) =>
                setGuestCount(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <BedDouble className="h-4 w-4 text-primary" /> Pilih Kamar
          </h2>
          <div className="mt-4 space-y-3">
            {rooms.map((r) => {
              const active = r.id === roomId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRoomId(r.id);
                    setPromo(null);
                  }}
                  className={
                    "flex w-full items-center gap-4 rounded-xl border p-3 text-left transition " +
                    (active
                      ? "border-primary bg-primary-50"
                      : "border-slate-200 hover:border-primary/50")
                  }
                >
                  <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    <Image
                      src={r.image_url ?? "/placeholder.svg"}
                      alt={r.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">{r.name}</p>
                    <p className="text-xs text-slate-500">
                      Kapasitas {r.capacity} orang &middot; Sisa {r.stock}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primary">
                      {formatRupiah(r.price_per_night)}
                    </p>
                    <p className="text-[11px] text-slate-400">/malam</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="lg:col-span-1">
        <div className="sticky top-24 space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Ringkasan Pesanan</h2>
          <div className="space-y-2 text-sm text-slate-600">
            <div className="flex justify-between">
              <span>Hotel</span>
              <span className="font-semibold text-slate-800">{hotel.name}</span>
            </div>
            <div className="flex justify-between">
              <span>Kamar</span>
              <span className="font-semibold text-slate-800">
                {room?.name ?? "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Jumlah</span>
              <span className="font-semibold text-slate-800">
                {roomCount} kamar
              </span>
            </div>
            <div className="flex justify-between">
              <span>Durasi</span>
              <span className="font-semibold text-slate-800">
                {nights} malam
              </span>
            </div>
          </div>
          <PromoCodeInput
            key={subtotal}
            type="hotel"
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
            Buat Pesanan
          </Button>
          <p className="text-center text-xs text-slate-400">
            Pesanan dibuat dengan status menunggu pembayaran.
          </p>
        </div>
      </aside>
    </form>
  );
}
