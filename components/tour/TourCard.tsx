import Link from "next/link";
import { Clock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui";
import { FallbackImage } from "@/components/shared/FallbackImage";
import { formatRupiah } from "@/lib/utils";
import { destinationMedia } from "@/lib/destinations";
import type { TourPackage } from "@/types";

export function TourCard({ tour }: { tour: TourPackage }) {
  const media = destinationMedia(tour.destination);
  const imageSrc = tour.image_url ?? media?.image ?? null;
  const imageAlt = tour.image_url
    ? `${tour.title} - paket tour ${tour.destination}`
    : media?.alt ?? tour.title;

  return (
    <Link
      href={`/tour/${tour.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <FallbackImage
          src={imageSrc}
          alt={imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 380px"
          className="object-cover transition duration-500 group-hover:scale-105"
        />
        <Badge className="absolute left-3 top-3 bg-white/90 text-primary">
          <Clock className="h-3 w-3" /> {tour.duration}
        </Badge>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1 text-xs font-medium text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-accent-dark" />
          {tour.destination}
        </div>
        <h3 className="mt-1.5 line-clamp-2 flex-1 font-semibold text-slate-900 group-hover:text-primary">
          {tour.title}
        </h3>
        {tour.description && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
            {tour.description}
          </p>
        )}
        <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
          <div>
            <p className="text-[11px] text-slate-400">Mulai dari</p>
            <p className="text-lg font-bold text-primary">
              {formatRupiah(tour.price)}
            </p>
          </div>
          <span className="text-xs text-slate-400">/orang</span>
        </div>
      </div>
    </Link>
  );
}
