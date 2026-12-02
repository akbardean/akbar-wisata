import { z } from "zod";

export const DISCOUNT_TYPES = ["percent", "fixed"] as const;
export const DISCOUNT_APPLIES_TO = ["all", "bus", "hotel", "tour"] as const;
export const REVIEW_TYPES = ["bus", "hotel", "tour"] as const;

const optionalText = z.string().trim().optional();
const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} wajib diisi`);

const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug wajib diisi")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug hanya boleh huruf kecil, angka, dan tanda hubung",
  );

const timeSchema = (label: string) =>
  z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} harus format HH:MM`);

export const destinationSchema = z.object({
  name: requiredText("Nama destinasi"),
  slug: slugSchema,
  tagline: optionalText,
  image_url: optionalText,
  is_active: z.boolean(),
});
export type DestinationInput = z.infer<typeof destinationSchema>;

export const busCompanySchema = z.object({
  name: requiredText("Nama PO"),
  logo_url: optionalText,
  photos: z
    .array(
      z
        .string()
        .trim()
        .refine(
          (value) => value === "" || /^https?:\/\//i.test(value),
          "URL foto tidak valid",
        ),
    )
    .max(3, "Maksimal 3 foto per PO"),
  is_active: z.boolean(),
});
export type BusCompanyInput = z.infer<typeof busCompanySchema>;

const coordinate = (label: string, limit: number) =>
  optionalText.refine(
    (value) =>
      !value ||
      (Number.isFinite(Number(value)) && Math.abs(Number(value)) <= limit),
    `${label} tidak valid`,
  );

export const terminalSchema = z.object({
  city: requiredText("Kota"),
  name: requiredText("Nama terminal"),
  address: optionalText,
  lat: coordinate("Latitude", 90),
  lng: coordinate("Longitude", 180),
  maps_url: optionalText.refine(
    (value) => !value || /^https?:\/\//i.test(value),
    "URL Google Maps harus diawali http:// atau https://",
  ),
  notes: optionalText,
  is_active: z.boolean(),
  is_primary: z.boolean(),
});
export type TerminalInput = z.infer<typeof terminalSchema>;

export const busSchema = z.object({
  name: requiredText("Nama armada"),
  class: requiredText("Kelas"),
  origin: requiredText("Kota asal"),
  destination: requiredText("Kota tujuan"),
  departure_time: timeSchema("Jam berangkat"),
  arrival_time: timeSchema("Jam tiba"),
  price: z.number().int("Harga harus angka").min(0, "Harga tidak boleh negatif"),
  total_seats: z
    .number()
    .int("Jumlah kursi harus angka")
    .min(1, "Jumlah kursi minimal 1"),
  company_id: optionalText,
  facilities: z.array(z.string().trim().min(1)),
  image_url: optionalText,
  boarding_terminal_id: optionalText,
  dropoff_terminal_id: optionalText,
  boarding_note: optionalText,
  dropoff_note: optionalText,
  is_active: z.boolean(),
});
export type BusInput = z.infer<typeof busSchema>;

export const hotelSchema = z.object({
  name: requiredText("Nama hotel"),
  city: requiredText("Kota"),
  address: requiredText("Alamat"),
  description: optionalText,
  rating: z
    .number()
    .min(0, "Rating minimal 0")
    .max(5, "Rating maksimal 5"),
  facilities: z.array(z.string().trim().min(1)),
  image_url: optionalText,
  is_active: z.boolean(),
});
export type HotelInput = z.infer<typeof hotelSchema>;

export const roomSchema = z.object({
  hotel_id: z.string().uuid("Hotel tidak valid"),
  name: requiredText("Nama kamar"),
  price_per_night: z
    .number()
    .int("Harga harus angka")
    .min(0, "Harga tidak boleh negatif"),
  capacity: z.number().int().min(1, "Kapasitas minimal 1"),
  stock: z.number().int().min(0, "Stok tidak boleh negatif"),
  image_url: optionalText,
  is_active: z.boolean(),
});
export type RoomInput = z.infer<typeof roomSchema>;

export const itineraryItemSchema = z.object({
  day: requiredText("Hari"),
  title: requiredText("Judul"),
  description: optionalText,
});

export const tourSchema = z.object({
  slug: slugSchema,
  title: requiredText("Judul paket"),
  destination: requiredText("Destinasi"),
  duration: requiredText("Durasi"),
  price: z.number().int("Harga harus angka").min(0, "Harga tidak boleh negatif"),
  description: optionalText,
  itinerary: z.array(itineraryItemSchema),
  includes: z.array(z.string().trim().min(1)),
  excludes: z.array(z.string().trim().min(1)),
  image_url: optionalText,
  is_active: z.boolean(),
});
export type TourInput = z.infer<typeof tourSchema>;

export const discountSchema = z
  .object({
    code: optionalText,
    name: requiredText("Nama diskon"),
    type: z.enum(DISCOUNT_TYPES, { message: "Jenis diskon tidak valid" }),
    value: z.number().positive("Nilai diskon harus lebih dari 0"),
    applies_to: z.enum(DISCOUNT_APPLIES_TO, {
      message: "Cakupan diskon tidak valid",
    }),
    item_id: optionalText,
    min_purchase: z.number().int().min(0, "Minimal belanja tidak boleh negatif"),
    max_discount: z
      .number()
      .int()
      .min(0, "Maksimal diskon tidak boleh negatif")
      .nullable()
      .optional(),
    start_date: optionalText,
    end_date: optionalText,
    quota: z.number().int().min(0, "Kuota tidak boleh negatif").nullable().optional(),
    is_active: z.boolean(),
  })
  .refine(
    (data) =>
      !data.start_date || !data.end_date || data.end_date >= data.start_date,
    {
      message: "Tanggal berakhir harus setelah tanggal mulai",
      path: ["end_date"],
    },
  )
  .refine((data) => data.type !== "percent" || data.value <= 100, {
    message: "Diskon persen tidak boleh lebih dari 100",
    path: ["value"],
  });
export type DiscountInput = z.infer<typeof discountSchema>;

export const reviewSchema = z.object({
  rating: z.number().int().min(1, "Pilih rating").max(5),
  comment: z
    .string()
    .trim()
    .min(3, "Ulasan minimal 3 karakter")
    .max(1000, "Ulasan maksimal 1000 karakter"),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

export const roleSchema = z.enum(["user", "admin"]);
