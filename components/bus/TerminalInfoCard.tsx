import { AlertTriangle, Clock, MapPin, Navigation } from "lucide-react";
import { terminalAddress, terminalMapsUrl, type TerminalLike } from "@/lib/bus-terminals";
import { formatWaktu } from "@/lib/utils";
import type { BusWithCompany } from "@/types";

function TerminalBlock({
  label,
  terminal,
  time,
  timeLabel,
  note,
}: {
  label: string;
  terminal: TerminalLike | null;
  time: string;
  timeLabel: string;
  note: string | null;
}) {
  if (!terminal) return null;
  const maps = terminalMapsUrl(terminal);
  const address = terminalAddress(terminal);

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
        <MapPin className="h-3.5 w-3.5" /> {label}
      </p>
      <p className="mt-1.5 font-semibold text-slate-900">{terminal.name}</p>
      {terminal.city && (
        <p className="text-xs text-slate-500">{terminal.city}</p>
      )}
      {address && <p className="mt-1 text-sm text-slate-600">{address}</p>}
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
        <Clock className="h-3.5 w-3.5" /> {timeLabel} pukul {formatWaktu(time)}
      </p>
      {maps && (
        <a
          href={maps}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark"
        >
          <Navigation className="h-4 w-4" /> Buka di Google Maps
        </a>
      )}
    </div>
  );
}

/** Kartu titik naik/turun pada halaman detail bus. */
export function TerminalInfoCard({ bus }: { bus: BusWithCompany }) {
  if (!bus.boarding_terminal && !bus.dropoff_terminal) return null;

  return (
    <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">Titik Naik &amp; Turun</h2>
      <p className="mt-1 text-sm text-slate-500">
        Pastikan Anda menuju terminal yang benar sesuai jadwal.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <TerminalBlock
          label="Naik"
          terminal={bus.boarding_terminal}
          time={bus.departure_time}
          timeLabel="Berangkat"
          note={bus.boarding_note}
        />
        <TerminalBlock
          label="Turun"
          terminal={bus.dropoff_terminal}
          time={bus.arrival_time}
          timeLabel="Tiba"
          note={bus.dropoff_note}
        />
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        Harap tiba 30 menit sebelum keberangkatan.
      </p>
    </section>
  );
}
