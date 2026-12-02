import { AlertTriangle, MapPin, Navigation } from "lucide-react";
import {
  asTerminalLike,
  terminalAddress,
  terminalMapsUrl,
  type TerminalLike,
} from "@/lib/bus-terminals";
import type { BookingWithTerminals, BusBookingDetails } from "@/types";

function TerminalMini({
  label,
  terminal,
  note,
  variant,
}: {
  label: string;
  terminal: TerminalLike;
  note?: string | null;
  variant: "compact" | "full";
}) {
  if (variant === "compact") {
    return (
      <p className="flex items-start gap-1">
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        <span>
          <span className="font-medium text-slate-600">{label}:</span>{" "}
          {terminal.name}
          {terminal.city && terminal.city !== terminal.name
            ? `, ${terminal.city}`
            : ""}
        </span>
      </p>
    );
  }

  const maps = terminalMapsUrl(terminal);
  const address = terminalAddress(terminal);
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
        <MapPin className="h-3.5 w-3.5" /> {label}
      </p>
      <p className="mt-1 font-semibold text-slate-900">{terminal.name}</p>
      {terminal.city && <p className="text-xs text-slate-500">{terminal.city}</p>}
      {address && <p className="mt-1 text-sm text-slate-600">{address}</p>}
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
      {maps && (
        <a
          href={maps}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark"
        >
          <Navigation className="h-4 w-4" /> Buka di Google Maps
        </a>
      )}
    </div>
  );
}

/**
 * Menampilkan terminal yang benar-benar dipesan. Sumber utama adalah
 * snapshot di `bookings.details`; fallback ke kolom terminal hasil join
 * untuk booking lama.
 */
export function BookingTerminalInfo({
  booking,
  variant = "full",
}: {
  booking: BookingWithTerminals;
  variant?: "compact" | "full";
}) {
  if (booking.type !== "bus") return null;

  const details = booking.details as BusBookingDetails | null;
  const boarding =
    asTerminalLike(details?.boarding_terminal) ??
    asTerminalLike(booking.boarding_terminal);
  const dropoff =
    asTerminalLike(details?.dropoff_terminal) ??
    asTerminalLike(booking.dropoff_terminal);

  if (!boarding && !dropoff) return null;

  if (variant === "compact") {
    return (
      <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
        {boarding && <TerminalMini label="Naik" terminal={boarding} variant="compact" />}
        {dropoff && <TerminalMini label="Turun" terminal={dropoff} variant="compact" />}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-900">Titik Naik &amp; Turun</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {boarding && (
          <TerminalMini
            label="Naik"
            terminal={boarding}
            note={details?.boarding_note}
            variant="full"
          />
        )}
        {dropoff && (
          <TerminalMini
            label="Turun"
            terminal={dropoff}
            note={details?.dropoff_note}
            variant="full"
          />
        )}
      </div>
      <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Harap tiba 30 menit sebelum keberangkatan.
      </p>
    </section>
  );
}
