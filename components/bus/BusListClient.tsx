"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { BusCard } from "@/components/bus/BusCard";
import { EmptyState, ErrorState } from "@/components/ui";
import { formatTanggalISO, isSupabaseConfigured, dummyDataAktif } from "@/lib/utils";
import { KOTA_LIST } from "@/lib/constants";
import { Select, Input, Button } from "@/components/ui";
import type { BusCompany, BusWithCompany } from "@/types";

const KOTA_OPTIONS = KOTA_LIST.map((kota) => ({ label: kota, value: kota }));

export function BusListClient({
  initialBuses,
  companies,
}: {
  initialBuses: BusWithCompany[];
  companies: BusCompany[];
}) {
  const searchParams = useSearchParams();
  const [origin, setOrigin] = useState(searchParams.get("origin") || "");
  const [destination, setDestination] = useState(
    searchParams.get("destination") || "",
  );
  const date = searchParams.get("date") || "";
  const passengers = searchParams.get("passengers") || "";
  const [company, setCompany] = useState("");
  const [keyword, setKeyword] = useState("");
  const [terminal, setTerminal] = useState("");

  const poOptions = useMemo(
    () => companies.map((c) => ({ label: c.name, value: c.id })),
    [companies],
  );

  const terminalOptions = useMemo(() => {
    const names = new Set<string>();
    for (const bus of initialBuses) {
      if (bus.boarding_terminal?.name) names.add(bus.boarding_terminal.name);
      if (bus.dropoff_terminal?.name) names.add(bus.dropoff_terminal.name);
    }
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b, "id"))
      .map((name) => ({ label: name, value: name }));
  }, [initialBuses]);

  const filtered = useMemo(() => {
    let result = [...initialBuses];
    if (origin) {
      result = result.filter((b) => b.origin === origin);
    }
    if (destination) {
      result = result.filter((b) => b.destination === destination);
    }
    if (company) {
      result = result.filter((b) => b.company_id === company);
    }
    if (terminal) {
      result = result.filter(
        (b) =>
          b.boarding_terminal?.name === terminal ||
          b.dropoff_terminal?.name === terminal,
      );
    }
    if (keyword) {
      const k = keyword.toLowerCase();
      result = result.filter(
        (b) =>
          b.name.toLowerCase().includes(k) ||
          b.origin.toLowerCase().includes(k) ||
          b.destination.toLowerCase().includes(k) ||
          (b.company?.name ?? "").toLowerCase().includes(k) ||
          (b.boarding_terminal?.name ?? "").toLowerCase().includes(k) ||
          (b.dropoff_terminal?.name ?? "").toLowerCase().includes(k),
      );
    }
    return result;
  }, [initialBuses, origin, destination, company, terminal, keyword]);

  const hasConfig = isSupabaseConfigured() || dummyDataAktif();

  if (!hasConfig) {
    return (
      <ErrorState
        title="Supabase belum dikonfigurasi"
        description="Tambahkan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di file .env.local atau aktifkan NEXT_PUBLIC_USE_DUMMY_DATA=true untuk mencoba mode demo."
      />
    );
  }

  const routeLabel =
    origin || destination
      ? `${origin || "Semua kota"} → ${destination || "Semua kota"}`
      : "";
  const showSummary = Boolean(routeLabel || keyword || terminal);

  return (
    <Container className="py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">
          Tiket Bus &amp; Travel
        </h1>
        <p className="text-sm text-slate-500">
          Temukan tiket bus terlengkap ke berbagai kota di Indonesia.
        </p>
        <p className="text-xs text-slate-400">
          Jadwal dan harga bersifat contoh untuk demo.
        </p>
      </div>

      <div className="mt-6 grid gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-2 lg:grid-cols-5">
        <Select
          label="Asal"
          placeholder="Semua kota"
          options={KOTA_OPTIONS}
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
        />
        <Select
          label="Tujuan"
          placeholder="Semua kota"
          options={KOTA_OPTIONS}
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        />
        <Select
          label="Perusahaan (PO)"
          placeholder="Semua PO"
          options={poOptions}
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <Select
          label="Terminal"
          placeholder="Semua terminal"
          options={terminalOptions}
          value={terminal}
          onChange={(e) => setTerminal(e.target.value)}
        />
        <Input
          label="Cari"
          placeholder="Nama armada, PO, kota..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <div className="flex items-end md:col-span-2 lg:col-span-5">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setOrigin("");
              setDestination("");
              setCompany("");
              setTerminal("");
              setKeyword("");
            }}
            className="w-full"
          >
            Reset Filter
          </Button>
        </div>
      </div>

      {showSummary && (
        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm text-primary">
          <Search className="h-4 w-4 shrink-0" />
          <span>
            Menampilkan hasil untuk{" "}
            <span className="font-semibold text-primary-dark">
              &apos;{routeLabel || keyword || terminal}&apos;
            </span>
            {routeLabel && keyword && (
              <>
                {" "}
                dengan kata kunci{" "}
                <span className="font-semibold text-primary-dark">
                  &apos;{keyword}&apos;
                </span>
              </>
            )}
          </span>
          {routeLabel && date && (
            <span className="text-slate-500">
              · {formatTanggalISO(date)}
            </span>
          )}
          {routeLabel && passengers && (
            <span className="text-slate-500">· {passengers} penumpang</span>
          )}
          <span className="ml-auto font-medium text-slate-600">
            {filtered.length} jadwal
          </span>
        </div>
      )}

      <div className="mt-8 space-y-4">
        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada jadwal ditemukan"
            description="Coba ubah filter pencarian Anda untuk menemukan jadwal yang sesuai."
          />
        ) : (
          filtered.map((bus) => <BusCard key={bus.id} bus={bus} />)
        )}
      </div>
    </Container>
  );
}
