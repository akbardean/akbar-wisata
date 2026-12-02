import Link from "next/link";
import { ArrowRight, Clock, MapPin, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui";
import { BusPhoto } from "@/components/bus/BusPhoto";
import { formatRupiah } from "@/lib/utils";
import type { BusWithCompany } from "@/types";

export function BusCard({ bus }: { bus: BusWithCompany }) {
  const po = bus.company?.name ?? null;
  const rating = bus.company?.rating ?? null;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:shadow-lg sm:flex-row">
      <div className="relative h-40 w-full shrink-0 overflow-hidden bg-slate-100 sm:h-auto sm:w-52">
        <BusPhoto
          photos={bus.photos}
          name={bus.name}
          companyName={bus.company?.name}
          companySlug={bus.company?.slug}
          alt={`Bus ${bus.name} kelas ${bus.class} rute ${bus.origin} ke ${bus.destination}`}
          sizes="(max-width: 640px) 100vw, 208px"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            {po && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                {po}
                {rating !== null && (
                  <span className="flex items-center gap-0.5 text-amber-500">
                    <Star className="h-3 w-3 fill-amber-500" />
                    {rating}
                  </span>
                )}
              </p>
            )}
            <h3 className="font-semibold text-slate-900">{bus.name}</h3>
            <Badge variant="info" className="mt-1">
              Kelas {bus.class}
            </Badge>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Mulai dari</p>
            <p className="text-lg font-bold text-primary">
              {formatRupiah(bus.price)}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 text-sm text-slate-600">
          <div className="flex flex-col">
            <span className="font-semibold text-slate-800">
              {bus.departure_time}
            </span>
            <span className="text-xs text-slate-500">{bus.origin}</span>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <div className="flex flex-col">
            <span className="font-semibold text-slate-800">
              {bus.arrival_time}
            </span>
            <span className="text-xs text-slate-500">{bus.destination}</span>
          </div>
        </div>

        {(bus.boarding_terminal || bus.dropoff_terminal) && (
          <div className="mt-3 space-y-0.5 text-xs text-slate-500">
            {bus.boarding_terminal && (
              <p className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  <span className="font-medium text-slate-600">Naik:</span>{" "}
                  {bus.boarding_terminal.name}
                </span>
              </p>
            )}
            {bus.dropoff_terminal && (
              <p className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  <span className="font-medium text-slate-600">Turun:</span>{" "}
                  {bus.dropoff_terminal.name}
                </span>
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {bus.departure_time}-
              {bus.arrival_time}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {bus.total_seats} kursi
            </span>
          </div>
          <Link
            href={`/bus/${bus.id}`}
            className="text-sm font-semibold text-primary hover:text-primary-dark"
          >
            Pilih Kursi
          </Link>
        </div>
      </div>
    </div>
  );
}
