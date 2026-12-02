import { z } from "zod";

/** Jenis pesanan yang didukung RPC laporan pendapatan. */
export const REVENUE_TYPES = ["all", "bus", "hotel", "tour"] as const;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Tanggal tidak valid");

export const revenueQuerySchema = z
  .object({
    from: isoDate,
    to: isoDate,
    type: z.enum(REVENUE_TYPES).default("all"),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).default(""),
    format: z.enum(["xlsx", "csv"]).default("xlsx"),
  })
  .refine((value) => value.from <= value.to, {
    message: "Tanggal awal tidak boleh setelah tanggal akhir",
    path: ["from"],
  })
  .refine(
    (value) => {
      const from = new Date(`${value.from}T00:00:00Z`).getTime();
      const to = new Date(`${value.to}T00:00:00Z`).getTime();
      return (to - from) / 86_400_000 <= 1095;
    },
    { message: "Rentang tanggal maksimal 3 tahun", path: ["to"] },
  );

export type RevenueQuery = z.infer<typeof revenueQuerySchema>;

/** Ambil nilai pertama dari URLSearchParams (atau string kosong). */
function firstParam(params: URLSearchParams, key: string): string {
  return params.get(key) ?? "";
}

/**
 * Validasi semua parameter query API laporan pendapatan.
 * Mengembalikan null bila tidak valid (pemanggil balas 400).
 */
export function parseRevenueQuery(params: URLSearchParams): RevenueQuery | null {
  const parsed = revenueQuerySchema.safeParse({
    from: firstParam(params, "from"),
    to: firstParam(params, "to"),
    type: firstParam(params, "type") || "all",
    page: firstParam(params, "page") || "1",
    pageSize: firstParam(params, "pageSize") || "10",
    search: firstParam(params, "search"),
    format: firstParam(params, "format") || "xlsx",
  });
  return parsed.success ? parsed.data : null;
}
