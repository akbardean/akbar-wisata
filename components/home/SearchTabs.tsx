"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Bus,
  CalendarDays,
  Building2,
  Hotel,
  MapPin,
  Palmtree,
  Search,
  UserRound,
  Users,
} from "lucide-react";
import { Button, DatePicker, Input, Select } from "@/components/ui";
import { DESTINATION_LIST } from "@/lib/destinations";
import { useToday } from "@/hooks/useToday";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "bus", label: "Tiket Bus", icon: Bus },
  { id: "hotel", label: "Hotel", icon: Hotel },
  { id: "tour", label: "Paket Tour", icon: Palmtree },
] as const;

type TabId = (typeof TABS)[number]["id"];

type FieldErrors = Partial<
  Record<"origin" | "destination" | "checkout", string>
>;

function buildUrl(path: string, params: [string, string][]) {
  const query = params
    .filter(([, value]) => value !== "" && value != null)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return query ? `${path}?${query}` : path;
}

export function SearchTabs({
  destinationNames = [],
}: {
  destinationNames?: string[];
}) {
  const router = useRouter();

  const destinationOptions = React.useMemo(() => {
    const names = Array.from(
      new Set([...destinationNames, ...DESTINATION_LIST]),
    );
    return names.map((kota) => ({ label: kota, value: kota }));
  }, [destinationNames]);

  const [tab, setTab] = React.useState<TabId>("bus");
  const [errors, setErrors] = React.useState<FieldErrors>({});

  const today = useToday();
  const [origin, setOrigin] = React.useState("Jakarta");
  const [destination, setDestination] = React.useState("Bandung");
  const [tanggal, setTanggal] = React.useState("");
  const tanggalValue = tanggal || today;
  const [passengers, setPassengers] = React.useState("1");
  const [city, setCity] = React.useState("");
  const [checkin, setCheckin] = React.useState("");
  const checkinValue = checkin || today;
  const [checkout, setCheckout] = React.useState("");
  const [guests, setGuests] = React.useState("2");
  const [tourDest, setTourDest] = React.useState("");
  const [tourDate, setTourDate] = React.useState("");
  const [tourCount, setTourCount] = React.useState("");

  function clearErrors() {
    setErrors({});
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    if (tab === "bus") {
      if (origin === destination) {
        setErrors({ destination: "Kota asal dan tujuan tidak boleh sama" });
        return;
      }
      router.push(
        buildUrl("/bus", [
          ["origin", origin],
          ["destination", destination],
          ["date", tanggalValue],
          ["passengers", passengers],
        ]),
      );
    } else if (tab === "hotel") {
      if (checkout && checkinValue && checkout <= checkinValue) {
        setErrors({ checkout: "Check-out harus setelah check-in" });
        return;
      }
      router.push(
        buildUrl("/hotel", [
          ["city", city],
          ["checkin", checkinValue],
          ["checkout", checkout],
          ["guests", guests],
        ]),
      );
    } else {
      router.push(buildUrl("/tour", [["q", tourDest]]));
    }
  }

  function swap() {
    setErrors({});
    setOrigin(destination);
    setDestination(origin);
  }

  return (
    <div className="w-full rounded-3xl bg-white p-4 shadow-[0_24px_60px_-24px_rgba(5,46,22,0.55)] sm:p-5">
      <div
        role="tablist"
        aria-label="Jenis pencarian"
        className="flex gap-1 rounded-2xl bg-slate-100 p-1"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(t.id);
                clearErrors();
              }}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors duration-200 sm:gap-2 sm:px-3 sm:text-sm",
                active
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-500 hover:bg-white/70 hover:text-slate-700",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className={cn(
          "mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2",
          tab === "bus" ? "lg:grid-cols-5" : "lg:grid-cols-4",
        )}
      >
        {tab === "bus" && (
          <>
            <Select
              label="Kota Asal"
              icon={MapPin}
              options={destinationOptions}
              value={origin}
              error={errors.origin}
              onChange={(e) => {
                setOrigin(e.target.value);
                clearErrors();
              }}
            />
            <Select
              label="Kota Tujuan"
              icon={MapPin}
              options={destinationOptions}
              value={destination}
              error={errors.destination}
              labelAction={
                <button
                  type="button"
                  onClick={swap}
                  className="flex items-center gap-1 text-xs font-medium text-primary transition hover:text-primary-dark"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Tukar
                </button>
              }
              onChange={(e) => {
                setDestination(e.target.value);
                clearErrors();
              }}
            />
            <DatePicker
              label="Tanggal Berangkat"
              icon={CalendarDays}
              value={tanggalValue}
              min={today}
              onChange={(e) => setTanggal(e.target.value)}
            />
            <Input
              label="Jumlah Penumpang"
              icon={UserRound}
              type="number"
              min={1}
              inputMode="numeric"
              value={passengers}
              onChange={(e) => setPassengers(e.target.value)}
            />
          </>
        )}

        {tab === "hotel" && (
          <>
            <Select
              label="Kota/Destinasi"
              icon={Building2}
              placeholder="Semua kota"
              options={destinationOptions}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <DatePicker
              label="Check-in"
              icon={CalendarDays}
              value={checkinValue}
              min={today}
              onChange={(e) => setCheckin(e.target.value)}
            />
            <DatePicker
              label="Check-out"
              icon={CalendarDays}
              value={checkout}
              min={checkinValue}
              error={errors.checkout}
              onChange={(e) => {
                setCheckout(e.target.value);
                clearErrors();
              }}
            />
            <Input
              label="Tamu & Kamar"
              icon={Users}
              type="number"
              min={1}
              inputMode="numeric"
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            />
          </>
        )}

        {tab === "tour" && (
          <>
            <Select
              label="Destinasi"
              icon={MapPin}
              placeholder="Semua destinasi"
              options={destinationOptions}
              value={tourDest}
              onChange={(e) => setTourDest(e.target.value)}
            />
            <DatePicker
              label="Tanggal Keberangkatan (opsional)"
              icon={CalendarDays}
              value={tourDate}
              min={today}
              onChange={(e) => setTourDate(e.target.value)}
            />
            <Input
              label="Jumlah Peserta (opsional)"
              icon={Users}
              type="number"
              min={1}
              inputMode="numeric"
              value={tourCount}
              onChange={(e) => setTourCount(e.target.value)}
            />
          </>
        )}

        <Button type="submit" size="md" className="w-full self-end">
          <Search className="h-4 w-4" />
          Cari
        </Button>
      </form>
    </div>
  );
}
