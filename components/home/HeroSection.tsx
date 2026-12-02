import Image from "next/image";
import { ShieldCheck, Sparkles, Star } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { SearchTabs } from "./SearchTabs";
import { SITE_TAGLINE } from "@/lib/constants";
import { getDestinations } from "@/lib/data/catalog";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?auto=format&fit=crop&w=1920&q=80";

export async function HeroSection() {
  const destinations = await getDestinations();
  const destinationNames = destinations.map((d) => d.name);

  return (
    <section className="relative overflow-x-clip">
      <Image
        src={HERO_IMAGE}
        alt="Pemandangan wisata Indonesia"
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-primary-dark/90 via-primary-dark/70 to-primary/40" />

      <Container className="relative pb-10 pt-14 sm:pb-14 sm:pt-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-primary-light" />
            Agen perjalanan terpercaya sejak 2015
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-5xl">
            {SITE_TAGLINE}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Pesan tiket bus, kamar hotel, dan paket tour wisata ke seluruh
            Indonesia dengan harga terbaik. Proses cepat, aman, dan tanpa
            ribet.
          </p>

          <div className="mt-6 flex flex-wrap gap-5 text-xs text-slate-200">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary-light" />
              Pembayaran aman
            </span>
            <span className="flex items-center gap-2">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              Rating 4.9/5
            </span>
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary-light" />
              Harga transparan
            </span>
          </div>
        </div>

        <div className="relative z-10 -mb-24 mt-12 sm:-mb-32 sm:mt-16">
          <SearchTabs destinationNames={destinationNames} />
        </div>
      </Container>
    </section>
  );
}
