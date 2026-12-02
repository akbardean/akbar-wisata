import Link from "next/link";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Container } from "@/components/layout/Container";
import { FallbackImage } from "@/components/shared/FallbackImage";
import { DESTINASI, destinationMedia } from "@/lib/destinations";
import { getDestinations } from "@/lib/data/catalog";

const SPANS: Record<string, string> = {
  Bali: "sm:col-span-2 sm:row-span-2",
};

export async function PopularDestinations() {
  const rows = await getDestinations();

  const items =
    rows.length > 0
      ? rows.map((d) => ({
          name: d.name,
          tagline: d.tagline ?? "",
          image: d.image_url ?? destinationMedia(d.name)?.image ?? null,
          alt: `${d.name} - ${d.tagline ?? "destinasi wisata"}`,
        }))
      : DESTINASI.map((d) => ({
          name: d.name,
          tagline: d.tagline,
          image: d.image,
          alt: d.alt,
        }));

  if (items.length === 0) return null;

  return (
    <section className="pb-16 pt-24 sm:pb-20 sm:pt-32">
      <Container>
        <SectionHeading
          eyebrow="Destinasi Favorit"
          title="Destinasi Populer di Indonesia"
          description="Pilih dari deretan destinasi terbaik yang paling banyak dicari wisatawan."
        />

        <div className="mt-10 grid auto-rows-[180px] grid-cols-2 gap-4 sm:grid-cols-4">
          {items.map((dest) => (
            <Link
              key={dest.name}
              href={`/tour?q=${encodeURIComponent(dest.name)}`}
              className={`group relative overflow-hidden rounded-2xl ${SPANS[dest.name] ?? ""}`}
            >
              <FallbackImage
                src={dest.image}
                alt={dest.alt}
                fill
                sizes="(max-width: 640px) 50vw, 25vw"
                className="object-cover transition duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/10 to-transparent" />
              <div className="absolute bottom-0 left-0 p-4">
                <p className="text-sm font-bold text-white sm:text-base">
                  {dest.name}
                </p>
                <p className="text-[11px] text-slate-200">{dest.tagline}</p>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
