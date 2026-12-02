"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { HotelCard } from "@/components/hotel/HotelCard";
import { Button, EmptyState, ErrorState, Input, Select } from "@/components/ui";
import {
  formatTanggalISO,
  isSupabaseConfigured,
  dummyDataAktif,
} from "@/lib/utils";
import { HOTEL_BINTANG, KOTA_LIST } from "@/lib/constants";
import type { Hotel } from "@/types";

const KOTA_OPTIONS = KOTA_LIST.map((kota) => ({ label: kota, value: kota }));
const RATING_OPTIONS = HOTEL_BINTANG.map((b) => ({
  label: `${b} bintang`,
  value: b,
}));

export interface HotelWithPrice extends Hotel {
  startPrice: number | null;
}

export function HotelListClient({
  hotels,
}: {
  hotels: HotelWithPrice[];
}) {
  const searchParams = useSearchParams();
  const [city, setCity] = useState(searchParams.get("city") || "");
  const checkin = searchParams.get("checkin") || "";
  const checkout = searchParams.get("checkout") || "";
  const guests = searchParams.get("guests") || "";
  const [rating, setRating] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sort, setSort] = useState("populer");

  const filtered = useMemo(() => {
    let result = [...hotels];
    if (city) result = result.filter((h) => h.city === city);
    if (rating) result = result.filter((h) => h.rating >= Number(rating));
    if (keyword) {
      const k = keyword.toLowerCase();
      result = result.filter(
        (h) =>
          h.name.toLowerCase().includes(k) ||
          h.city.toLowerCase().includes(k),
      );
    }
    if (sort === "rating") {
      result.sort((a, b) => b.rating - a.rating);
    } else if (sort === "murah") {
      result.sort(
        (a, b) =>
          (a.startPrice ?? Number.MAX_SAFE_INTEGER) -
          (b.startPrice ?? Number.MAX_SAFE_INTEGER),
      );
    } else if (sort === "mahal") {
      result.sort((a, b) => (b.startPrice ?? 0) - (a.startPrice ?? 0));
    }
    return result;
  }, [hotels, city, rating, keyword, sort]);

  const hasConfig = isSupabaseConfigured() || dummyDataAktif();

  if (!hasConfig) {
    return (
      <ErrorState
        title="Supabase belum dikonfigurasi"
        description="Tambahkan konfigurasi Supabase di .env.local atau aktifkan NEXT_PUBLIC_USE_DUMMY_DATA=true untuk mode demo."
      />
    );
  }

  const showSummary = Boolean(city || keyword || checkin || checkout);

  return (
    <Container className="py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Hotel Terbaik</h1>
        <p className="text-sm text-slate-500">
          Pesan kamar hotel berkualitas dengan harga terbaik di berbagai kota.
        </p>
      </div>

      <div className="mt-6 grid gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Kota"
          placeholder="Semua kota"
          options={KOTA_OPTIONS}
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <Select
          label="Minimal Rating"
          placeholder="Semua rating"
          options={RATING_OPTIONS}
          value={rating}
          onChange={(e) => setRating(e.target.value)}
        />
        <Input
          label="Cari"
          placeholder="Nama hotel, kota..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <Select
          label="Urutkan"
          options={[
            { label: "Paling Populer", value: "populer" },
            { label: "Rating Tertinggi", value: "rating" },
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
            setCity("");
            setRating("");
            setKeyword("");
            setSort("populer");
          }}
        >
          Reset Filter
        </Button>
      </div>

      {showSummary && (
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm text-primary">
          <Search className="h-4 w-4 shrink-0" />
          <span>
            Menampilkan hasil untuk{" "}
            <span className="font-semibold text-primary-dark">
              &apos;{city || keyword || "Semua kota"}&apos;
            </span>
          </span>
          {checkin && (
            <span className="text-slate-500">
              Â· check-in {formatTanggalISO(checkin)}
            </span>
          )}
          {checkout && (
            <span className="text-slate-500">
              Â· check-out {formatTanggalISO(checkout)}
            </span>
          )}
          {guests && (
            <span className="text-slate-500">Â· {guests} tamu &amp; kamar</span>
          )}
          <span className="ml-auto font-medium text-slate-600">
            {filtered.length} hotel
          </span>
        </div>
      )}

      <div className="mt-8">
        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada hotel ditemukan"
            description="Coba sesuaikan filter atau kata kunci pencarian Anda."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((hotel) => (
              <HotelCard
                key={hotel.id}
                hotel={hotel}
                startPrice={hotel.startPrice ?? undefined}
              />
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}
