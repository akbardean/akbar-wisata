"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, RefreshCw, XCircle } from "lucide-react";
import { Spinner } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { BusAvailability } from "@/types";

/**
 * Menampilkan sisa kursi per tanggal dan menonaktifkan kursi yang sudah dipesan.
 * Server tetap penentu akhir (create_booking_secure).
 */
export function BusSeatPicker({
  busId,
  travelDate,
  totalSeats,
  selected,
  onToggle,
  onAvailabilityChange,
}: {
  busId: string;
  travelDate: string;
  totalSeats: number;
  selected: string[];
  onToggle: (seat: string) => void;
  onAvailabilityChange?: (remaining: number, opened: boolean) => void;
}) {
  const [state, setState] = useState<{
    key: string;
    value: BusAvailability | null;
  } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const requestKey = travelDate ? `${busId}|${travelDate}|${reloadToken}` : "";
  const availability =
    requestKey && state && state.key === requestKey ? state.value : null;
  const loading = Boolean(requestKey) && state?.key !== requestKey;

  useEffect(() => {
    if (!travelDate) return;
    const supabase = createClient();
    if (!supabase) return;

    let cancelled = false;

    // setState hanya dipanggil setelah await (.then), bukan sinkron di body
    // effect, agar tidak memicu render berantai saat efek berjalan.
    void supabase
      .rpc("get_bus_availability", {
        p_bus_id: busId,
        p_date: travelDate,
      })
      .then(({ data }) => {
        if (cancelled) return;
        const mapped = (data ?? null) as BusAvailability | null;
        setState({ key: requestKey, value: mapped });
        onAvailabilityChange?.(
          mapped?.seats_remaining ?? totalSeats,
          mapped?.opened ?? false,
        );
      });

    return () => {
      cancelled = true;
    };
  }, [busId, travelDate, requestKey, totalSeats, onAvailabilityChange]);

  const taken = new Set(availability?.seats_taken ?? []);
  const seatNumbers = Array.from({ length: totalSeats }, (_, i) =>
    String(i + 1),
  );
  const opened = availability?.opened ?? false;
  const full = availability ? availability.seats_remaining <= 0 : false;

  return (
    <div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5" /> Kapasitas {totalSeats} kursi
        </span>
        {loading ? (
          <span className="flex items-center gap-1.5 text-slate-400">
            <Spinner className="h-3 w-3" /> Memuat ketersediaan…
          </span>
        ) : availability ? (
          opened ? (
            <span
              className={cn(
                "font-semibold",
                full ? "text-red-600" : "text-primary",
              )}
            >
              Sisa {availability.seats_remaining} dari {availability.seats_total}{" "}
              kursi
            </span>
          ) : (
            <span className="font-semibold text-amber-600">
              Tanggal ini belum dibuka
            </span>
          )
        ) : null}
      </div>

      {availability && !opened && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Keberangkatan untuk tanggal ini belum dibuka. Silakan pilih tanggal
          lain.
        </div>
      )}
      {availability && opened && full && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Kursi untuk tanggal ini sudah penuh. Silakan pilih tanggal lain.
        </div>
      )}

      <div className="mt-5 overflow-x-auto">
        <div className="mx-auto w-fit rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
            <span>Depan</span>
            <button
              type="button"
              onClick={() => setReloadToken((t) => t + 1)}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-0.5 hover:text-primary"
            >
              <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
              Perbarui
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: Math.ceil(totalSeats / 4) }).map((_, row) => {
              const cols = [0, 1, null, 2, 3];
              return cols.map((col, ci) => {
                if (col === null) {
                  return <span key={`aisle-${row}-${ci}`} className="w-9" />;
                }
                const index = row * 4 + col;
                const seat = seatNumbers[index];
                if (!seat) {
                  return <span key={`empty-${row}-${ci}`} className="h-9 w-9" />;
                }
                const isSelected = selected.includes(seat);
                const isTaken = taken.has(seat);
                return (
                  <button
                    key={seat}
                    type="button"
                    disabled={isTaken}
                    title={isTaken ? `Kursi ${seat} sudah dipesan` : undefined}
                    onClick={() => !isTaken && onToggle(seat)}
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-semibold transition",
                      isTaken
                        ? "cursor-not-allowed border-slate-200 bg-slate-200 text-slate-400 line-through"
                        : isSelected
                          ? "border-primary bg-primary text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary",
                    )}
                  >
                    {seat}
                  </button>
                );
              });
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-slate-200 bg-white" />
          Tersedia
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded bg-primary" />
          Dipilih
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-slate-200 bg-slate-200" />
          Sudah dipesan
        </span>
      </div>

      {opened && availability && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
          Total dibayar dihitung otomatis saat membuat pesanan.
        </p>
      )}
    </div>
  );
}
