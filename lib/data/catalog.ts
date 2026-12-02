import { existsSync } from "node:fs";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public";
import { getAdminClient } from "@/lib/supabase/admin";
import { dummyDataAktif } from "@/lib/utils";
import { BUS_COMPANIES, busCompanyInfo } from "@/lib/bus-companies";
import {
  dummyBuses,
  dummyHotels,
  dummyRooms,
  dummyTours,
} from "./dummy";
import type {
  Bus,
  BusCompany,
  BusPhoto,
  BusTerminal,
  BusTerminalRef,
  BusWithCompany,
  Destination,
  Hotel,
  ReviewWithAuthor,
  Room,
  TourPackage,
} from "@/types";

function fallbackAktif(): boolean {
  return dummyDataAktif();
}

const BUS_TERMINAL_FIELDS = "id, city, name, address, lat, lng, maps_url, notes";

// Kolom yang benar-benar dipakai kartu/halaman detail bus. `facilities` dan
// `created_at` tidak dirender sehingga tidak perlu diambil.
const BUS_FIELDS =
  "id, name, class, origin, destination, departure_time, arrival_time, price, total_seats, image_url, company_id, is_active, boarding_terminal_id, dropoff_terminal_id, boarding_note, dropoff_note";

const BUS_COMPANY_FIELDS =
  "id, name, slug, description, rating, logo_url, photos";

const BUS_SELECT = `${BUS_FIELDS}, company:bus_companies(${BUS_COMPANY_FIELDS}), boarding_terminal:bus_terminals!buses_boarding_terminal_id_fkey(${BUS_TERMINAL_FIELDS}), dropoff_terminal:bus_terminals!buses_dropoff_terminal_id_fkey(${BUS_TERMINAL_FIELDS})`;

// Dipakai bila migrasi 0015 belum dijalankan di database (mis. build awal).
// Terminal jatuh ke fallback utama kota yang kosong, foto PO tetap dicoba.
// Fallback untuk database yang belum menjalankan 0015: tanpa kolom terminal.
const BUS_FIELDS_LEGACY =
  "id, name, class, origin, destination, departure_time, arrival_time, price, total_seats, image_url, company_id, facilities, is_active, created_at";

// ...dan tanpa `photos` bila 0008 juga belum dijalankan.
const BUS_COMPANY_FIELDS_FALLBACK = "id, name, slug, description, rating, logo_url";
const BUS_SELECT_FALLBACK = `${BUS_FIELDS_LEGACY}, company:bus_companies(${BUS_COMPANY_FIELDS_FALLBACK})`;

const HOTEL_FIELDS =
  "id, name, city, address, description, rating, image_url, is_active";

const HOTEL_DETAIL_FIELDS = `${HOTEL_FIELDS}, facilities, created_at`;

const ROOM_FIELDS =
  "id, hotel_id, name, price_per_night, capacity, stock, image_url, is_active";

const TOUR_FIELDS =
  "id, slug, title, destination, duration, price, description, image_url, is_active";

const TOUR_DETAIL_FIELDS =
  "id, slug, title, destination, duration, price, description, itinerary, includes, excludes, images, image_url, is_active, created_at";

const DESTINATION_FIELDS = "id, name, slug, tagline, image_url, is_active";

const REVIEW_FIELDS =
  "id, user_id, type, item_id, rating, comment, is_visible, created_at";

interface BusRow extends Bus {
  company: (BusCompany & { photos: string[] }) | null;
  boarding_terminal: BusTerminalRef | null;
  dropoff_terminal: BusTerminalRef | null;
}

interface TerminalIndex {
  byId: Map<string, BusTerminalRef>;
  primaryByCity: Map<string, BusTerminalRef>;
}

function normalisasiKota(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** Cek file lokal di public/ tanpa melempar error (aman saat build). */
function publicFileExists(src: string): boolean {
  if (!src.startsWith("/")) return true; // URL upload/admin
  try {
    return existsSync(path.join(process.cwd(), "public", src.replace(/^\/+/, "")));
  } catch {
    return false;
  }
}

function fotoStatis(po: ReturnType<typeof busCompanyInfo>): BusPhoto[] {
  return (po?.images ?? []).filter((photo) => publicFileExists(photo.src));
}

/** Ambil semua terminal aktif sekali per pemanggilan (hindari N+1). */
let terminalTableReady: boolean | null = null;

/**
 * Daftar terminal aktif. Di-cache lintas request dengan tag `bus_terminals`
 * agar `getBuses` + `getBusById` tidak menembak tabel yang sama berulang kali.
 */
async function getActiveTerminals(): Promise<BusTerminal[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("bus_terminals");

  if (terminalTableReady === false) return [];

  const supabase = getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("bus_terminals")
    .select(
      "id, city, name, address, lat, lng, maps_url, notes, is_active, is_primary",
    )
    .eq("is_active", true)
    .order("name")
    .limit(500);

  if (error) {
    terminalTableReady = false;
    console.warn(
      "loadTerminalIndex: tabel bus_terminals belum tersedia —",
      error.message,
    );
    return [];
  }
  terminalTableReady = true;
  return (data ?? []) as BusTerminal[];
}

async function loadTerminalIndex(): Promise<TerminalIndex> {
  const index: TerminalIndex = { byId: new Map(), primaryByCity: new Map() };
  const terminals = await getActiveTerminals();

  for (const row of terminals) {
    const ref: BusTerminalRef = {
      id: row.id,
      city: row.city,
      name: row.name,
      address: row.address,
      lat: row.lat,
      lng: row.lng,
      maps_url: row.maps_url,
      notes: row.notes,
    };
    index.byId.set(ref.id, ref);
    if (row.is_primary) {
      index.primaryByCity.set(normalisasiKota(row.city), ref);
    }
  }
  return index;
}

function pilihTerminal(
  id: string | null,
  joined: BusTerminalRef | null,
  kota: string,
  index: TerminalIndex,
): BusTerminalRef | null {
  if (joined) return joined;
  if (id) {
    const found = index.byId.get(id);
    if (found) return found;
  }
  return index.primaryByCity.get(normalisasiKota(kota)) ?? null;
}

/** Rakit foto + fallback terminal utama kota, tanpa query tambahan. */
function attachBusMeta(bus: BusRow, index: TerminalIndex): BusWithCompany {
  const po = busCompanyInfo(bus.company?.slug) ?? busCompanyInfo(bus.company?.name);
  const photos: BusPhoto[] = [];
  const seen = new Set<string>();
  const push = (photo: BusPhoto) => {
    if (!photo.src || seen.has(photo.src)) return;
    seen.add(photo.src);
    photos.push(photo);
  };

  const own = bus.image_url?.trim();
  if (own) push({ src: own, alt: `Foto ${bus.name}` });
  for (const src of bus.company?.photos ?? []) {
    if (src) push({ src, alt: `Armada ${bus.company?.name ?? bus.name}` });
  }
  for (const photo of fotoStatis(po)) push(photo);

  return {
    ...bus,
    company: bus.company,
    photos,
    boarding_terminal: pilihTerminal(
      bus.boarding_terminal_id,
      bus.boarding_terminal,
      bus.origin,
      index,
    ),
    dropoff_terminal: pilihTerminal(
      bus.dropoff_terminal_id,
      bus.dropoff_terminal,
      bus.destination,
      index,
    ),
  };
}

// Mode dummy: sertakan join PO dari sumber tunggal lib/bus-companies.ts
function withDummyCompany(buses: Bus[]): BusWithCompany[] {
  return buses.map((bus) => {
    const po = busCompanyInfo(bus.company_id);
    return {
      ...bus,
      company: po
        ? {
            id: po.slug,
            name: po.name,
            slug: po.slug,
            description: null,
            rating: null,
            logo_url: null,
            photos: [],
          }
        : null,
      photos: fotoStatis(po),
      boarding_terminal: null,
      dropoff_terminal: null,
    };
  });
}

export async function getBuses(): Promise<BusWithCompany[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("buses", "bus_terminals");

  if (fallbackAktif()) return withDummyCompany(dummyBuses);

  const supabase = getPublicClient();
  if (!supabase) return [];

  const [primary, index] = await Promise.all([
    supabase
      .from("buses")
      .select(BUS_SELECT)
      .eq("is_active", true)
      .order("departure_time", { ascending: true })
      .limit(500),
    loadTerminalIndex(),
  ]);

  let rows = (primary.data ?? []) as unknown as BusRow[];
  let error = primary.error;

  if (error) {
    console.warn(
      "getBuses: join terminal gagal, memakai select dasar —",
      error.message,
    );
    const fallback = await supabase
      .from("buses")
      .select(BUS_SELECT_FALLBACK)
      .eq("is_active", true)
      .order("departure_time", { ascending: true })
      .limit(500);
    rows = (fallback.data ?? []) as unknown as BusRow[];
    error = fallback.error;
  }

  if (error) {
    console.error("getBuses:", error.message);
    return [];
  }
  return rows.map((bus) => attachBusMeta(bus, index));
}

export async function getBusById(id: string): Promise<BusWithCompany | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("buses", "bus_terminals");

  if (fallbackAktif()) {
    const found = dummyBuses.find((b) => b.id === id) ?? null;
    return found ? (withDummyCompany([found])[0] ?? null) : null;
  }

  const supabase = getPublicClient();
  if (!supabase) return null;

  const [primary, index] = await Promise.all([
    supabase
      .from("buses")
      .select(BUS_SELECT)
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle(),
    loadTerminalIndex(),
  ]);

  let row = (primary.data ?? null) as unknown as BusRow | null;
  let error = primary.error;

  if (error) {
    console.warn(
      "getBusById: join terminal gagal, memakai select dasar —",
      error.message,
    );
    const fallback = await supabase
      .from("buses")
      .select(BUS_SELECT_FALLBACK)
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle();
    row = (fallback.data ?? null) as unknown as BusRow | null;
    error = fallback.error;
  }

  if (error) {
    console.error("getBusById:", error.message);
    return null;
  }
  if (!row) return null;
  return attachBusMeta(row, index);
}

export async function getBusCompanies(): Promise<BusCompany[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("bus_companies");

  if (fallbackAktif()) {
    return BUS_COMPANIES.map((c) => ({
      id: c.slug,
      name: c.name,
      logo_url: null,
      slug: c.slug,
      description: null,
      rating: null,
      photos: [],
      is_active: true,
      created_at: "",
    }));
  }

  const supabase = getPublicClient();
  if (!supabase) return [];

  const primary = await supabase
    .from("bus_companies")
    .select(BUS_COMPANY_FIELDS)
    .eq("is_active", true)
    .order("name")
    .limit(200);

  let rows = primary.data;
  let error = primary.error;

  if (error?.message?.includes("photos")) {
    // Database belum menjalankan 0008: ulangi tanpa kolom `photos`.
    const fallback = await supabase
      .from("bus_companies")
      .select(BUS_COMPANY_FIELDS_FALLBACK)
      .eq("is_active", true)
      .order("name")
      .limit(200);
    rows = fallback.data as unknown as typeof rows;
    error = fallback.error;
  }

  if (error) {
    console.error("getBusCompanies:", error.message);
    return [];
  }
  // Hanya kolom yang dipakai daftar bus; lihat BUS_COMPANY_FIELDS.
  return (rows ?? []) as unknown as BusCompany[];
}

export async function getHotels(): Promise<Hotel[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("hotels");

  if (fallbackAktif()) return dummyHotels;

  const supabase = getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("hotels")
    .select(HOTEL_FIELDS)
    .eq("is_active", true)
    .order("rating", { ascending: false })
    .limit(200);

  if (error) {
    console.error("getHotels:", error.message);
    return [];
  }
  // Kartu hotel hanya butuh HOTEL_FIELDS (facilities ada di getHotelById).
  return (data ?? []) as unknown as Hotel[];
}

export async function getHotelById(id: string): Promise<Hotel | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("hotels");

  if (fallbackAktif()) return dummyHotels.find((h) => h.id === id) ?? null;

  const supabase = getPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("hotels")
    .select(HOTEL_DETAIL_FIELDS)
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("getHotelById:", error.message);
    return null;
  }
  return data;
}

export async function getRoomsByHotel(hotelId: string): Promise<Room[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("hotels");

  if (fallbackAktif()) {
    return dummyRooms.filter((r) => r.hotel_id === hotelId);
  }

  const supabase = getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("rooms")
    .select(ROOM_FIELDS)
    .eq("hotel_id", hotelId)
    .eq("is_active", true)
    .order("price_per_night", { ascending: true })
    .limit(200);

  if (error) {
    console.error("getRoomsByHotel:", error.message);
    return [];
  }
  return data ?? [];
}

export async function getAllRooms(): Promise<Room[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("hotels");

  if (fallbackAktif()) return dummyRooms;

  const supabase = getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("rooms")
    .select(ROOM_FIELDS)
    .eq("is_active", true)
    .order("price_per_night", { ascending: true })
    .limit(2000);

  if (error) {
    console.error("getAllRooms:", error.message);
    return [];
  }
  return data ?? [];
}

export async function getTours(): Promise<TourPackage[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("tours");

  if (fallbackAktif()) return dummyTours;

  const supabase = getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("tour_packages")
    .select(TOUR_FIELDS)
    .eq("is_active", true)
    .order("price", { ascending: true })
    .limit(500);

  if (error) {
    console.error("getTours:", error.message);
    return [];
  }
  // Daftar tour memakai TOUR_FIELDS; JSON berat ada di getTourBySlug.
  return (data ?? []) as unknown as TourPackage[];
}

export async function getTourBySlug(slug: string): Promise<TourPackage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("tours");

  if (fallbackAktif()) {
    return dummyTours.find((t) => t.slug === slug) ?? null;
  }

  const supabase = getPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("tour_packages")
    .select(TOUR_DETAIL_FIELDS)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("getTourBySlug:", error.message);
    return null;
  }
  return data;
}

export async function getTourById(id: string): Promise<TourPackage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("tours");

  if (fallbackAktif()) return dummyTours.find((t) => t.id === id) ?? null;

  const supabase = getPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("tour_packages")
    .select(TOUR_DETAIL_FIELDS)
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("getTourById:", error.message);
    return null;
  }
  return data;
}

export async function getDestinations(): Promise<Destination[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("destinations");

  const supabase = getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("destinations")
    .select(DESTINATION_FIELDS)
    .eq("is_active", true)
    .order("name", { ascending: true })
    .limit(200);

  if (error) {
    console.error("getDestinations:", error.message);
    return [];
  }
  return (data ?? []) as unknown as Destination[];
}

export async function getItemReviews(
  type: "bus" | "hotel" | "tour",
  itemId: string,
): Promise<ReviewWithAuthor[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("reviews");

  const supabase = getAdminClient() ?? getPublicClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("reviews")
    .select(`${REVIEW_FIELDS}, profiles!reviews_user_id_fkey(full_name, avatar_url)`)
    .eq("type", type)
    .eq("item_id", itemId)
    .eq("is_visible", true)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("getItemReviews:", error.message);
    return [];
  }
  return (data ?? []) as unknown as ReviewWithAuthor[];
}
