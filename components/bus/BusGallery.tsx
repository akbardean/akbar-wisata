"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { BusPhoto } from "@/components/bus/BusPhoto";
import type { BusPhoto as BusPhotoData } from "@/types";

/**
 * Galeri detail bus: gambar besar + thumbnail. `priority` hanya untuk
 * gambar utama. Bila foto belum tersedia, fallback kartu PO tetap tampil.
 */
export function BusGallery({
  photos,
  name,
  companyName,
  companySlug,
  alt,
}: {
  photos: BusPhotoData[];
  name: string;
  companyName?: string | null;
  companySlug?: string | null;
  alt?: string;
}) {
  const [active, setActive] = React.useState(0);
  const selected = photos[active] ?? null;

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-100">
        <BusPhoto
          photos={selected ? [selected] : []}
          name={name}
          companyName={companyName}
          companySlug={companySlug}
          alt={alt}
          priority
          sizes="(max-width: 1024px) 100vw, 66vw"
        />
      </div>

      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, index) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Tampilkan ${photo.alt}`}
              aria-pressed={index === active}
              className={cn(
                "relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition",
                index === active
                  ? "ring-2 ring-primary ring-offset-2"
                  : "hover:opacity-80",
              )}
            >
              <BusPhoto
                photos={[photo]}
                name={name}
                companyName={companyName}
                companySlug={companySlug}
                alt={photo.alt}
                sizes="96px"
              />
            </button>
          ))}
        </div>
      )}

      {selected?.credit && (
        <p className="text-xs text-slate-400">
          Foto: {selected.credit}
          {selected.license ? ` · ${selected.license}` : ""}
        </p>
      )}
    </div>
  );
}
