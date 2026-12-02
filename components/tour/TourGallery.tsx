"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function TourGallery({
  images,
  title,
}: {
  images: string[];
  title: string;
}) {
  const list = images.length > 0 ? images : ["/placeholder.svg"];
  const [active, setActive] = useState(0);

  return (
    <div>
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-100">
        <Image
          src={list[active]}
          alt={`${title} - foto ${active + 1}`}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 66vw"
          className="object-cover"
        />
      </div>

      {list.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {list.map((img, index) => (
            <button
              key={img}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                "relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 ring-2 transition",
                index === active ? "ring-primary" : "ring-transparent",
              )}
            >
              <Image
                src={img}
                alt={`${title} thumbnail ${index + 1}`}
                fill
                sizes="25vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
