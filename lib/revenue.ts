/**
 * Tipe dan helper untuk hasil RPC `admin_revenue_summary`.
 * Fungsi SQL mengembalikan jsonb; di sini kita normalkan ke bentuk TypeScript.
 */

export interface RevenueMonth {
  /** Kunci bulan "YYYY-MM" dalam zona waktu Asia/Jakarta. */
  month: string;
  bus: number;
  hotel: number;
  tour: number;
  total: number;
  orders: number;
}

export interface RevenueSummary {
  total: number;
  orders: number;
  previousTotal: number;
  previousOrders: number;
  /** Total sepanjang waktu (kartu "Total Pendapatan" yang lama). */
  allTimeTotal: number;
  allTimeOrders: number;
  months: RevenueMonth[];
}

export const EMPTY_REVENUE_SUMMARY: RevenueSummary = {
  total: 0,
  orders: 0,
  previousTotal: 0,
  previousOrders: 0,
  allTimeTotal: 0,
  allTimeOrders: 0,
  months: [],
};

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Mengubah jsonb dari Supabase menjadi RevenueSummary yang aman dipakai UI. */
export function parseRevenueSummary(value: unknown): RevenueSummary {
  if (!value || typeof value !== "object") return EMPTY_REVENUE_SUMMARY;
  const raw = value as Record<string, unknown>;
  const rawMonths = Array.isArray(raw.months) ? raw.months : [];

  const months: RevenueMonth[] = rawMonths.map((item) => {
    const m = (item ?? {}) as Record<string, unknown>;
    return {
      month: typeof m.month === "string" ? m.month : "",
      bus: asNumber(m.bus),
      hotel: asNumber(m.hotel),
      tour: asNumber(m.tour),
      total: asNumber(m.total),
      orders: asNumber(m.orders),
    };
  });

  return {
    total: asNumber(raw.total),
    orders: asNumber(raw.orders),
    previousTotal: asNumber(raw.previous_total),
    previousOrders: asNumber(raw.previous_orders),
    allTimeTotal: asNumber(raw.all_time_total),
    allTimeOrders: asNumber(raw.all_time_orders),
    months,
  };
}

/**
 * Persentase perubahan terhadap periode sebelumnya.
 * null bila periode sebelumnya nol (tidak ada basis perbandingan).
 */
export function changePercent(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

function monthParts(month: string): [number, number] | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) return null;
  return [year, monthNumber];
}

/** Label pendek bulan Indonesia, mis. "Jan 26". */
export function monthLabelShort(month: string): string {
  const parts = monthParts(month);
  if (!parts) return month || "-";
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return date.toLocaleDateString("id-ID", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

/** Label lengkap bulan Indonesia, mis. "Januari 2026". */
export function monthLabelLong(month: string): string {
  const parts = monthParts(month);
  if (!parts) return month || "-";
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return date.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function summaryHasData(summary: RevenueSummary): boolean {
  return summary.total > 0 || summary.months.some((m) => m.total > 0);
}
