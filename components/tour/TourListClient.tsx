"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { TourCard } from "@/components/tour/TourCard";
import { Button, EmptyState, ErrorState, Input, Select } from "@/components/ui";
import { isSupabaseConfigured, dummyDataAktif } from "@/lib/utils";
import type { TourPackage } from "@/types";

export function TourListClient({ tours }: { tours: TourPackage[] }) {
  const searchParams = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";
  const matchedDestination = useMemo(() => {
    if (!query) return "";
    const found = tours.find(
      (t) => t.destination.toLowerCase() === query.toLowerCase(),
    );
    return found?.destination ?? "";
  }, [tours, query]);
  const [destination, setDestination] = useState(matchedDestination);
  const [keyword, setKeyword] = useState(matchedDestination ? "" : query);
  const [sort, setSort] = useState("populer");

  const destinations = useMemo(() => {
    const unique = Array.from(
      new Set(tours.map((t) => t.destination)),
    ).sort((a, b) => a.localeCompare(b, "id"));
    return unique.map((d) => ({ label: d, value: d }));
  }, [tours]);

  const filtered = useMemo(() => {
    let result = [...tours];
    if (destination)
      result = result.filter(
        (t) => t.destination.toLowerCase() === destination.toLowerCase(),
      );
    if (keyword) {
      const k = keyword.toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(k) ||
          t.destination.toLowerCase().includes(k) ||
          (t.description ?? "").toLowerCase().includes(k),
      );
    }
    if (sort === "murah") result.sort((a, b) => a.price - b.price);
    else if (sort === "mahal") result.sort((a, b) => b.price - a.price);
    return result;
  }, [tours, destination, keyword, sort]);

  const hasConfig = isSupabaseConfigured() || dummyDataAktif();

  if (!hasConfig) {
    return (
      <ErrorState
        title="Supabase belum dikonfigurasi"
        description="Tambahkan konfigurasi Supabase di .env.local atau aktifkan NEXT_PUBLIC_USE_DUMMY_DATA=true untuk mode demo."
      />
    );
  }

  return (
    <Container className="py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Paket Tour Wisata</h1>
        <p className="text-sm text-slate-500">
          Pilih paket perjalanan lengkap dengan itinerary dan fasilitas terbaik.
        </p>
      </div>

      <div className="mt-6 grid gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-4">
        <Select
          label="Destinasi"
          placeholder="Semua destinasi"
          options={destinations}
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        />
        <div className="md:col-span-2">
          <Input
            label="Cari"
            placeholder="Nama paket, destinasi..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <Select
          label="Urutkan"
          options={[
            { label: "Paling Populer", value: "populer" },
            { label: "Harga Termurah", value: "murah" },
            { label: "Harga Tertinggi", value: "mahal" },
          ]}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        />
      </div>

      <div className="mt-4 flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setDestination("");
            setKeyword("");
            setSort("populer");
          }}
        >
          Reset Filter
        </Button>
      </div>

      {destination || keyword ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm text-primary">
          <Search className="h-4 w-4 shrink-0" />
          <span>
            Menampilkan hasil untuk{" "}
            <span className="font-semibold text-primary-dark">
              &apos;{destination || keyword}&apos;
            </span>
          </span>
          <span className="ml-auto font-medium text-slate-600">
            {filtered.length} paket tour
          </span>
        </div>
      ) : null}

      <div className="mt-8">
        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada paket tour ditemukan"
            description="Coba ubah destinasi atau kata kunci pencarian Anda."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}
