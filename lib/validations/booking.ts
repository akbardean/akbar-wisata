import { z } from "zod";
import { TOUR_PICKUP_TIMES } from "@/lib/constants";

export const BOOKING_TYPES = ["bus", "hotel", "tour"] as const;

const JAM_JEMPUT_ERROR = "Pilih jam penjemputan";

function jamJemputValid(value: string): boolean {
  return (TOUR_PICKUP_TIMES as readonly string[]).includes(value);
}

/** Titik penjemputan tour — nama field = nama kolom bookings.pickup_*. */
export const pickupPointSchema = z.object({
  pickup_city: z
    .string()
    .trim()
    .min(1, "Kota atau kecamatan penjemputan wajib diisi")
    .max(120, "Kota atau kecamatan terlalu panjang"),
  pickup_address: z
    .string()
    .trim()
    .min(10, "Alamat penjemputan wajib diisi (minimal 10 karakter)")
    .max(300, "Alamat penjemputan terlalu panjang (maksimal 300 karakter)"),
  pickup_notes: z
    .string()
    .trim()
    .max(300, "Catatan terlalu panjang (maksimal 300 karakter)")
    .optional(),
  pickup_lat: z
    .union([z.string().regex(/^-?[0-9]{1,2}(\.[0-9]{1,7})?$/, "Lintang tidak valid"), z.literal("")])
    .optional(),
  pickup_lng: z
    .union([z.string().regex(/^-?[0-9]{1,3}(\.[0-9]{1,7})?$/, "Bujur tidak valid"), z.literal("")])
    .optional(),
  // Jam jemput WAJIB dan hanya boleh salah satu dari TOUR_PICKUP_TIMES.
  pickup_time: z
    .string()
    .min(1, JAM_JEMPUT_ERROR)
    .refine(jamJemputValid, JAM_JEMPUT_ERROR),
});

export type PickupPointValues = z.infer<typeof pickupPointSchema>;

export const EMPTY_PICKUP: PickupPointValues = {
  pickup_city: "",
  pickup_address: "",
  pickup_notes: "",
  pickup_lat: "",
  pickup_lng: "",
  pickup_time: "",
};

/**
 * Validasi persetujuan S&K di client. Pesan errornya sengaja sama dengan
 * validasi server (bookingPayloadSchema) dan RPC create_booking_secure.
 */
export const termsAgreementSchema = z.object({
  accept_terms: z.boolean().refine((value) => value === true, {
    message:
      "Anda harus menyetujui Syarat & Ketentuan dan Kebijakan Pembatalan.",
  }),
});

export type TermsAgreementValues = z.infer<typeof termsAgreementSchema>;

export const bookingPayloadSchema = z
  .object({
    type: z.enum(BOOKING_TYPES),
    item_id: z.string().min(1, "Item tidak valid"),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    quantity: z.coerce.number().int().min(1, "Jumlah minimal 1"),
    details: z.record(z.string(), z.unknown()),
    promo_code: z
      .string()
      .trim()
      .max(50, "Kode promo terlalu panjang")
      .optional()
      .nullable(),
  })
  .superRefine((payload, ctx) => {
    const acceptTerms = payload.details?.accept_terms;
    if (acceptTerms !== true) {
      ctx.addIssue({
        code: "custom",
        path: ["details", "accept_terms"],
        message:
          "Anda harus menyetujui Syarat & Ketentuan dan Kebijakan Pembatalan.",
      });
    }

    if (payload.type !== "tour") return;
    const pickup = pickupPointSchema.safeParse(payload.details);
    if (!pickup.success) {
      for (const issue of pickup.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["details", ...issue.path],
          message: issue.message,
        });
      }
    }
  });

export type BookingPayload = z.infer<typeof bookingPayloadSchema>;

export const promoPreviewSchema = z.object({
  code: z.string().trim().min(1, "Masukkan kode promo"),
  type: z.enum(BOOKING_TYPES),
  amount: z.coerce.number().int().min(0),
});

export type PromoPreviewInput = z.infer<typeof promoPreviewSchema>;
