import Link from "next/link";
import { MapPin } from "lucide-react";
import { StarRating } from "@/components/shared/StarRating";
import { FallbackImage } from "@/components/shared/FallbackImage";
import { formatRupiah } from "@/lib/utils";
import type { Hotel, Room } from "@/types";

export function HotelCard({
  hotel,
  startPrice,
}: {
  hotel: Hotel;
  startPrice?: number;
}) {
  return (
    <Link
      href={`/hotel/${hotel.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <FallbackImage
          src={hotel.image_url ?? null}
          alt={`${hotel.name} di ${hotel.city}`}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 380px"
          className="object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-primary">
          {hotel.rating.toFixed(1)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-1 font-semibold text-slate-900 group-hover:text-primary">
          {hotel.name}
        </h3>
        <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-accent-dark" />
          <span className="line-clamp-1">{hotel.city}</span>
        </div>
        <StarRating value={hotel.rating} className="mt-2" />
        <div className="mt-auto border-t border-slate-100 pt-3">
          {typeof startPrice === "number" ? (
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[11px] text-slate-400">Mulai dari</p>
                <p className="text-lg font-bold text-primary">
                  {formatRupiah(startPrice)}
                </p>
              </div>
              <span className="text-xs text-slate-400">/malam</span>
            </div>
          ) : (
            <p className="text-sm font-semibold text-primary">Lihat kamar</p>
          )}
        </div>
      </div>
    </Link>
  );
}

export function RoomCard({ room }: { room: Room }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm sm:flex-row">
      <div className="relative h-40 w-full shrink-0 bg-slate-100 sm:h-auto sm:w-56">
        <FallbackImage
          src={room.image_url ?? null}
          alt={`Kamar ${room.name}`}
          fill
          sizes="(max-width: 640px) 100vw, 224px"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-semibold text-slate-900">{room.name}</h3>
        <p className="mt-1 text-sm text-slate-500">
          Kapasitas {room.capacity} orang &middot; Sisa {room.stock} kamar
        </p>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="text-xs text-slate-400">Harga per malam</p>
            <p className="text-xl font-bold text-primary">
              {formatRupiah(room.price_per_night)}
            </p>
          </div>
          <Link
            href={`/booking/hotel/${room.hotel_id}?room=${room.id}`}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
          >
            Pesan
          </Link>
        </div>
      </div>
    </div>
  );
}
