"use client";

import * as React from "react";
import Image from "next/image";
import { Bus } from "lucide-react";
import { busCompanyInfo, busCompanyInitials } from "@/lib/bus-companies";
import { cn } from "@/lib/utils";
import type { BusPhoto as BusPhotoData } from "@/types";

/**
 * Foto armada dengan fallback profesional: kartu warna khas PO, inisial,
 * dan ikon bus. Tidak pernah menampilkan teks "foto sementara" dan tidak
 * membuat request gambar ketika daftar foto kosong.
 */
export function BusPhoto({
  photos,
  name,
  companyName,
  companySlug,
  alt,
  sizes,
  priority = false,
  className,
  fallbackClassName,
}: {
  photos: BusPhotoData[];
  name: string;
  companyName?: string | null;
  companySlug?: string | null;
  alt?: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = React.useState<string[]>([]);
  const photo = photos.find((item) => !failed.includes(item.src)) ?? null;

  const po = busCompanyInfo(companySlug) ?? busCompanyInfo(companyName);
  const label = companyName?.trim() || name;
  const color = po?.color ?? "#14532d";
  const initials = busCompanyInitials(label);

  if (!photo) {
    return (
      <div
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-white",
          fallbackClassName,
        )}
        style={{
          background: `linear-gradient(135deg, ${color} 0%, #0f172a 100%)`,
        }}
        role="img"
        aria-label={alt ?? `Armada ${label}`}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
          <Bus className="h-5 w-5" />
        </span>
        <span className="text-sm font-bold tracking-wide">{initials || "BUS"}</span>
        <span className="line-clamp-2 text-[11px] font-medium text-white/80">
          {label}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={photo.src}
      alt={alt ?? photo.alt}
      fill
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
      onError={() =>
        setFailed((prev) =>
          prev.includes(photo.src) ? prev : [...prev, photo.src],
        )
      }
    />
  );
}
