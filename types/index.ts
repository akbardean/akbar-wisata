import type {
  BookingStatus,
  BookingType,
  Database,
  DiscountAppliesTo,
  DiscountType,
  EmailLogStatus,
  EmailTemplate,
  FulfillmentStatus,
  Json,
  PaymentStatus,
  RefundStatus,
  ReviewType,
  UserRole,
} from "./database";

export type {
  BookingStatus,
  BookingType,
  Database,
  DiscountAppliesTo,
  DiscountType,
  EmailLogStatus,
  EmailTemplate,
  FulfillmentStatus,
  Json,
  PaymentStatus,
  RefundStatus,
  ReviewType,
  UserRole,
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Bus = Database["public"]["Tables"]["buses"]["Row"];
export type BusCompany = Database["public"]["Tables"]["bus_companies"]["Row"];
export type BusTerminal = Database["public"]["Tables"]["bus_terminals"]["Row"];

/** Foto armada dari sumber tunggal lib/bus-companies.ts atau upload admin. */
export interface BusPhoto {
  src: string;
  alt: string;
  credit?: string;
  license?: string;
}

/** Data terminal yang cukup untuk kartu naik/turun (tanpa kolom internal). */
export type BusTerminalRef = Pick<
  BusTerminal,
  "id" | "city" | "name" | "address" | "lat" | "lng" | "maps_url" | "notes"
>;

// Bus dengan join bus_companies + terminal + foto yang sudah tersedia.
export type BusWithCompany = Bus & {
  company: Pick<
    BusCompany,
    "id" | "name" | "slug" | "description" | "rating" | "logo_url"
  > | null;
  boarding_terminal: BusTerminalRef | null;
  dropoff_terminal: BusTerminalRef | null;
  photos: BusPhoto[];
};
export type Destination = Database["public"]["Tables"]["destinations"]["Row"];
export type Hotel = Database["public"]["Tables"]["hotels"]["Row"];
export type Room = Database["public"]["Tables"]["rooms"]["Row"];
export type TourPackage = Database["public"]["Tables"]["tour_packages"]["Row"];
export type Discount = Database["public"]["Tables"]["discounts"]["Row"];
export type Review = Database["public"]["Tables"]["reviews"]["Row"];
export interface ReviewWithAuthor extends Review {
  profiles: { full_name: string | null; avatar_url: string | null } | null;
}
export type Booking = Database["public"]["Tables"]["bookings"]["Row"];
export type BookingWithTerminals = Booking & {
  boarding_terminal?: BusTerminalRef | null;
  dropoff_terminal?: BusTerminalRef | null;
};
export type Payment = Database["public"]["Tables"]["payments"]["Row"];
export type AdminLog = Database["public"]["Tables"]["admin_logs"]["Row"];
export type CsMessage = Database["public"]["Tables"]["cs_messages"]["Row"];
export type BookingVoucher =
  Database["public"]["Tables"]["booking_vouchers"]["Row"];
export type EmailLog = Database["public"]["Tables"]["email_logs"]["Row"];
export type BusInventory = Database["public"]["Tables"]["bus_inventory"]["Row"];
export type RoomInventory =
  Database["public"]["Tables"]["room_inventory"]["Row"];

export interface BusAvailability {
  opened: boolean;
  seats_total: number;
  seats_booked: number;
  seats_remaining: number;
  seats_taken: string[];
}

export interface RoomNightAvailability {
  date: string;
  opened: boolean;
  rooms_total: number;
  rooms_booked: number;
  rooms_remaining: number;
  price: number;
}

export interface RoomAvailability {
  base_price: number;
  nights_count: number;
  nights: RoomNightAvailability[];
}

export type DiscountStatus = "aktif" | "berakhir" | "dijadwalkan" | "nonaktif";

export interface ItineraryItem {
  day: string;
  title: string;
  description: string;
}

export interface BookingTerminalSnapshot {
  id?: string;
  city?: string | null;
  name: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  maps_url?: string | null;
  notes?: string | null;
}

export interface BusBookingDetails {
  bus_name: string;
  origin: string;
  destination: string;
  seats: string[];
  passengers: { name: string; phone: string }[];
  accept_terms?: boolean;
  boarding_terminal?: BookingTerminalSnapshot | null;
  dropoff_terminal?: BookingTerminalSnapshot | null;
  boarding_note?: string | null;
  dropoff_note?: string | null;
}

export interface HotelBookingDetails {
  hotel_name: string;
  room_id?: string;
  room_name: string;
  rooms?: number;
  room_count: number;
  guest_count: number;
  nights: number;
  accept_terms?: boolean;
}

export interface TourBookingDetails {
  tour_title: string;
  destination: string;
  participants: number;
  accept_terms?: boolean;
}

export interface AuthUser {
  id: string;
  email: string | null;
  profile: Profile | null;
}
