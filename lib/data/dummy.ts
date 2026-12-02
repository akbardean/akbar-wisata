import type { Json } from "@/types/database";
import type {
  Bus,
  Hotel,
  ItineraryItem,
  Room,
  TourPackage,
} from "@/types";
import { destinationMedia } from "@/lib/destinations";

const u = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

const dest = (name: string, fallbackId: string) =>
  destinationMedia(name)?.image ?? u(fallbackId);

type BusSeed = Omit<
  Bus,
  | "facilities"
  | "is_active"
  | "boarding_terminal_id"
  | "dropoff_terminal_id"
  | "boarding_note"
  | "dropoff_note"
>;

// Mode dummy: memakai 7 PO asli + foto dari lib/bus-companies.ts
// (image_url null → tampilan memakai foto PO /images/bus/<slug>/bus.svg).
const busSeeds: BusSeed[] = [
  {
    id: "bus-1",
    name: "Sinar Jaya Eksekutif",
    class: "Eksekutif",
    origin: "Jakarta",
    destination: "Yogyakarta",
    departure_time: "07:00",
    arrival_time: "14:30",
    price: 350000,
    total_seats: 40,
    image_url: null,
    company_id: "sinar-jaya",
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "bus-2",
    name: "Rosalia Indah Super Executive",
    class: "Super Executive",
    origin: "Jakarta",
    destination: "Surabaya",
    departure_time: "21:00",
    arrival_time: "07:00",
    price: 600000,
    total_seats: 30,
    image_url: null,
    company_id: "rosalia-indah",
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "bus-3",
    name: "Harapan Jaya Bisnis",
    class: "Bisnis",
    origin: "Surabaya",
    destination: "Malang",
    departure_time: "17:00",
    arrival_time: "19:30",
    price: 150000,
    total_seats: 43,
    image_url: null,
    company_id: "harapan-jaya",
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "bus-4",
    name: "Haryanto Eksekutif",
    class: "Eksekutif",
    origin: "Jakarta",
    destination: "Surabaya",
    departure_time: "19:00",
    arrival_time: "05:30",
    price: 500000,
    total_seats: 36,
    image_url: null,
    company_id: "haryanto",
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "bus-5",
    name: "Gunung Harta Eksekutif",
    class: "Eksekutif",
    origin: "Malang",
    destination: "Jakarta",
    departure_time: "18:00",
    arrival_time: "06:00",
    price: 500000,
    total_seats: 36,
    image_url: null,
    company_id: "gunung-harta",
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "bus-6",
    name: "Pahala Kencana Sleeper",
    class: "Sleeper",
    origin: "Jakarta",
    destination: "Denpasar",
    departure_time: "07:00",
    arrival_time: "08:00",
    price: 900000,
    total_seats: 24,
    image_url: null,
    company_id: "pahala-kencana",
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "bus-7",
    name: "Lorena Bisnis",
    class: "Bisnis",
    origin: "Jakarta",
    destination: "Semarang",
    departure_time: "19:30",
    arrival_time: "01:30",
    price: 250000,
    total_seats: 43,
    image_url: null,
    company_id: "lorena",
    created_at: "2025-01-01T00:00:00Z",
  },
];

export const dummyBuses: Bus[] = busSeeds.map((bus) => ({
  ...bus,
  facilities: [],
  is_active: true,
  boarding_terminal_id: null,
  dropoff_terminal_id: null,
  boarding_note: null,
  dropoff_note: null,
}));

type HotelSeed = Omit<Hotel, "is_active">;

const hotelSeeds: HotelSeed[] = [
  {
    id: "hotel-1",
    name: "Grand Akbar Hotel",
    city: "Jakarta",
    address: "Jl. Sudirman No. 45, Jakarta Pusat",
    description:
      "Hotel bintang lima di jantung kota Jakarta dengan pemandangan skyline dan akses mudah ke pusat bisnis.",
    rating: 5,
    image_url: u("photo-1566073771259-6a8506099945"),
    facilities: ["Kolam Renang", "WiFi", "Sarapan", "Gym", "Parkir"],
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "hotel-2",
    name: "Hotel Nusantara Bandung",
    city: "Bandung",
    address: "Jl. Asia Afrika No. 12, Bandung",
    description:
      "Hotel nyaman bernuansa tradisional Sunda, dekat dengan pusat perbelanjaan dan kuliner khas Bandung.",
    rating: 4,
    image_url: u("photo-1551882547-ff40c63fe5fa"),
    facilities: ["WiFi", "Sarapan", "Restoran", "Parkir"],
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "hotel-3",
    name: "Villa Ubud Resort",
    city: "Bali",
    address: "Jl. Monkey Forest, Ubud, Gianyar",
    description:
      "Resort mewah di tengah sawah Ubud dengan private pool dan suasana tropis yang menenangkan.",
    rating: 5,
    image_url: u("photo-1582719508461-905c673771fd"),
    facilities: ["Private Pool", "WiFi", "Spa", "Sarapan", "Antar Jemput"],
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "hotel-4",
    name: "Yogyakarta Heritage",
    city: "Yogyakarta",
    address: "Jl. Malioboro No. 88, Yogyakarta",
    description:
      "Hotel heritage bergaya keraton Jawa, hanya beberapa langkah dari Malioboro.",
    rating: 4,
    image_url: u("photo-1571896349842-33c89424de2d"),
    facilities: ["WiFi", "Sarapan", "Restoran", "Parkir"],
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "hotel-5",
    name: "Hotel Surabaya Plaza",
    city: "Surabaya",
    address: "Jl. Tunjungan No. 5, Surabaya",
    description:
      "Hotel bisnis modern dengan fasilitas lengkap di pusat kota Surabaya.",
    rating: 3,
    image_url: u("photo-1520250497591-112f2f40a3f4"),
    facilities: ["WiFi", "Sarapan", "Meeting Room", "Parkir"],
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "hotel-6",
    name: "Lombok Beach Resort",
    city: "Lombok",
    address: "Jl. Pantai Senggigi, Lombok",
    description:
      "Resort tepi pantai dengan akses langsung ke pasir putih dan sunset Senggigi.",
    rating: 5,
    image_url: u("photo-1611892440504-42a792e24d32"),
    facilities: ["Pantai Privat", "Kolam Renang", "WiFi", "Spa", "Sarapan"],
    created_at: "2025-01-01T00:00:00Z",
  },
];

export const dummyHotels: Hotel[] = hotelSeeds.map((hotel) => ({
  ...hotel,
  is_active: true,
}));

type RoomSeed = Omit<Room, "is_active">;

const roomSeeds: RoomSeed[] = [
  { id: "room-1a", hotel_id: "hotel-1", name: "Deluxe Room", price_per_night: 950000, capacity: 2, stock: 10, image_url: u("photo-1611892440504-42a792e24d32") },
  { id: "room-1b", hotel_id: "hotel-1", name: "Executive Suite", price_per_night: 1750000, capacity: 3, stock: 5, image_url: u("photo-1582719478250-c89cae4dc85b") },
  { id: "room-2a", hotel_id: "hotel-2", name: "Superior Room", price_per_night: 550000, capacity: 2, stock: 12, image_url: u("photo-1520250497591-112f2f40a3f4") },
  { id: "room-2b", hotel_id: "hotel-2", name: "Family Room", price_per_night: 850000, capacity: 4, stock: 6, image_url: u("photo-1590490360182-c33d57733427") },
  { id: "room-3a", hotel_id: "hotel-3", name: "Garden Villa", price_per_night: 1450000, capacity: 2, stock: 8, image_url: u("photo-1582719508461-905c673771fd") },
  { id: "room-3b", hotel_id: "hotel-3", name: "Pool Villa", price_per_night: 2350000, capacity: 4, stock: 4, image_url: u("photo-1571003123894-1f0594d2b5d9") },
  { id: "room-4a", hotel_id: "hotel-4", name: "Heritage Room", price_per_night: 480000, capacity: 2, stock: 14, image_url: u("photo-1571896349842-33c89424de2d") },
  { id: "room-4b", hotel_id: "hotel-4", name: "Royal Suite", price_per_night: 900000, capacity: 3, stock: 5, image_url: u("photo-1566073771259-6a8506099945") },
  { id: "room-5a", hotel_id: "hotel-5", name: "Standard Room", price_per_night: 350000, capacity: 2, stock: 20, image_url: u("photo-1551882547-ff40c63fe5fa") },
  { id: "room-5b", hotel_id: "hotel-5", name: "Business Room", price_per_night: 600000, capacity: 2, stock: 8, image_url: u("photo-1618773928121-c32242e63f39") },
  { id: "room-6a", hotel_id: "hotel-6", name: "Beach View Room", price_per_night: 1250000, capacity: 2, stock: 10, image_url: u("photo-1611892440504-42a792e24d32") },
  { id: "room-6b", hotel_id: "hotel-6", name: "Beachfront Villa", price_per_night: 2750000, capacity: 4, stock: 3, image_url: u("photo-1582719508461-905c673771fd") },
];

export const dummyRooms: Room[] = roomSeeds.map((room) => ({
  ...room,
  is_active: true,
}));

const itinerary = (items: ItineraryItem[]): Json =>
  items as unknown as Json;

type TourSeed = Omit<TourPackage, "is_active">;

const tourSeeds: TourSeed[] = [
  {
    id: "tour-1",
    slug: "bali-paradise-4d3n",
    title: "Bali Paradise 4 Hari 3 Malam",
    destination: "Bali",
    duration: "4 Hari 3 Malam",
    price: 2450000,
    description:
      "Nikmati keindahan Bali mulai dari Ubud, Tanah Lot, hingga pantai-pantai eksotis Nusa Penida.",
    itinerary: itinerary([
      { day: "Hari 1", title: "Kedatangan & Ubud", description: "Penjemputan bandara, check-in hotel, city tour Ubud dan Monkey Forest." },
      { day: "Hari 2", title: "Nusa Penida", description: "Trip ke Nusa Penida: Kelingking Beach, Broken Beach, Angel Billabong." },
      { day: "Hari 3", title: "Tanah Lot & Uluwatu", description: "Kunjungi Tanah Lot, Pura Uluwatu, dan tarian Kecak saat sunset." },
      { day: "Hari 4", title: "Belanja & Pulang", description: "Bebas belanja oleh-oleh lalu transfer ke bandara." },
    ]),
    includes: ["Hotel 3 malam", "Transport AC", "Driver & guide", "Tiket masuk wisata", "Sarapan"],
    excludes: ["Tiket pesawat", "Makan siang & malam", "Pengeluaran pribadi"],
    images: [dest("Bali", "photo-1537996194471-e657df975ab4")],
    image_url: dest("Bali", "photo-1537996194471-e657df975ab4"),
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "tour-2",
    slug: "yogyakarta-heritage-3d2n",
    title: "Yogyakarta Heritage 3 Hari 2 Malam",
    destination: "Yogyakarta",
    duration: "3 Hari 2 Malam",
    price: 1650000,
    description:
      "Jelajahi warisan budaya Yogyakarta: Candi Borobudur, Prambanan, Malioboro, dan Keraton.",
    itinerary: itinerary([
      { day: "Hari 1", title: "Malioboro", description: "Check-in hotel, jalan-jalan Malioboro, dan wisata kuliner Gudeg." },
      { day: "Hari 2", title: "Borobudur & Prambanan", description: "Sunrise Borobudur dilanjutkan Candi Prambanan." },
      { day: "Hari 3", title: "Keraton & Pulang", description: "Kunjungi Keraton Yogyakarta, belanja bakpia, transfer bandara." },
    ]),
    includes: ["Hotel 2 malam", "Transport AC", "Guide", "Tiket masuk wisata", "Sarapan"],
    excludes: ["Tiket pesawat", "Makan siang & malam", "Pengeluaran pribadi"],
    images: [dest("Yogyakarta", "photo-1596422846543-75c6fc197f07")],
    image_url: dest("Yogyakarta", "photo-1596422846543-75c6fc197f07"),
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "tour-3",
    slug: "raja-ampat-explorer-5d4n",
    title: "Raja Ampat Explorer 5 Hari 4 Malam",
    destination: "Raja Ampat",
    duration: "5 Hari 4 Malam",
    price: 7850000,
    description:
      "Petualangan menyelam dan snorkeling di surga bawah laut Raja Ampat Papua Barat.",
    itinerary: itinerary([
      { day: "Hari 1", title: "Sorong", description: "Penjemputan, transfer ke Waisai, check-in homestay." },
      { day: "Hari 2", title: "Piaynemo", description: "Trekking Piaynemo dan snorkeling Telaga Bintang." },
      { day: "Hari 3", title: "Wayag", description: "Eksplorasi karst Wayag yang ikonik." },
      { day: "Hari 4", title: "Arborek", description: "Snorkeling bersama manta dan desa Arborek." },
      { day: "Hari 5", title: "Pulang", description: "Kembali ke Sorong dan transfer bandara." },
    ]),
    includes: ["Homestay 4 malam", "Kapal & guide", "Alat snorkeling", "Tiket masuk", "Makan 3x sehari"],
    excludes: ["Tiket pesawat", "Asuransi", "Pengeluaran pribadi"],
    images: [dest("Raja Ampat", "photo-1596422846543-75c6fc197f07")],
    image_url: dest("Raja Ampat", "photo-1596422846543-75c6fc197f07"),
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "tour-4",
    slug: "bromo-sunrise-2d1n",
    title: "Bromo Sunrise 2 Hari 1 Malam",
    destination: "Bromo",
    duration: "2 Hari 1 Malam",
    price: 950000,
    description:
      "Saksikan matahari terbit legendaris dari Penanjakan dan jelajahi lautan pasir Bromo.",
    itinerary: itinerary([
      { day: "Hari 1", title: "Malang", description: "Penjemputan, perjalanan ke Bromo, check-in penginapan." },
      { day: "Hari 2", title: "Sunrise & Kawah", description: "Sunrise Penanjakan, kawah Bromo, Bukit Teletubbies, lalu pulang." },
    ]),
    includes: ["Penginapan 1 malam", "Jeep 4x4", "Transport AC", "Tiket masuk", "Sarapan"],
    excludes: ["Makan siang & malam", "Pengeluaran pribadi"],
    images: [dest("Bromo", "photo-1512100356356-de1b84283e18")],
    image_url: dest("Bromo", "photo-1512100356356-de1b84283e18"),
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "tour-5",
    slug: "komodo-adventure-3d2n",
    title: "Komodo Adventure 3 Hari 2 Malam",
    destination: "Labuan Bajo",
    duration: "3 Hari 2 Malam",
    price: 3450000,
    description:
      "Berlayar menuju Pulau Komodo, Pink Beach, dan Danau Kelimutu dengan liveaboard.",
    itinerary: itinerary([
      { day: "Hari 1", title: "Labuan Bajo", description: "Check-in kapal, menuju Pulau Rinca dan Kalong." },
      { day: "Hari 2", title: "Padar & Pink Beach", description: "Trekking Bukit Padar, berenang di Pink Beach." },
      { day: "Hari 3", title: "Manta Point", description: "Snorkeling di Manta Point lalu kembali ke Labuan Bajo." },
    ]),
    includes: ["Kapal liveaboard", "Guide", "Alat snorkeling", "Makan 3x", "Tiket masuk"],
    excludes: ["Tiket pesawat", "Pengeluaran pribadi"],
    images: [dest("Labuan Bajo", "photo-1604999565976-8913ad2dd7bd")],
    image_url: dest("Labuan Bajo", "photo-1604999565976-8913ad2dd7bd"),
    created_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "tour-6",
    slug: "danau-toba-escape-3d2n",
    title: "Danau Toba Escape 3 Hari 2 Malam",
    destination: "Danau Toba",
    duration: "3 Hari 2 Malam",
    price: 1750000,
    description:
      "Nikmati keindahan Danau Toba, Pulau Samosir, dan budaya Batak yang memukau.",
    itinerary: itinerary([
      { day: "Hari 1", title: "Parapat", description: "Perjalanan dari Medan ke Parapat, menginap tepi Danau Toba." },
      { day: "Hari 2", title: "Pulau Samosir", description: "City tour Samosir: Tomok, Ambarita, dan tarian Batak." },
      { day: "Hari 3", title: "Bukit Holbung", description: "Menyaksikan panorama Bukit Holbung lalu kembali ke Medan." },
    ]),
    includes: ["Hotel 2 malam", "Transport AC", "Kapal penyeberangan", "Guide", "Sarapan"],
    excludes: ["Tiket pesawat", "Makan siang & malam", "Pengeluaran pribadi"],
    images: [dest("Danau Toba", "photo-1469854523086-cc02fe5d8800")],
    image_url: dest("Danau Toba", "photo-1469854523086-cc02fe5d8800"),
    created_at: "2025-01-01T00:00:00Z",
  },
];

export const dummyTours: TourPackage[] = tourSeeds.map((tour) => ({
  ...tour,
  is_active: true,
}));
