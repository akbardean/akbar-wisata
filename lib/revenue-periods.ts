/** Preset periode untuk halaman laporan pendapatan. */

export type RevenuePeriod = "month" | "3m" | "6m" | "1y" | "custom";

export interface RevenueRange {
  from: string;
  to: string;
}

export type RevenuePresets = Record<RevenuePeriod, RevenueRange>;

export const REVENUE_PERIOD_LABELS: { value: RevenuePeriod; label: string }[] = [
  { value: "month", label: "Bulan Ini" },
  { value: "3m", label: "3 Bulan" },
  { value: "6m", label: "6 Bulan" },
  { value: "1y", label: "1 Tahun" },
  { value: "custom", label: "Kustom" },
];

function firstOfMonth(date: Date, monthsBack = 0): string {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - monthsBack, 1),
  )
    .toISOString()
    .slice(0, 10);
}

/**
 * Bangun rentang tanggal dari "hari ini" (YYYY-MM-DD, WIB).
 * Murni deterministik: aman dipakai di server maupun client.
 */
export function buildRevenuePresets(today: string): RevenuePresets {
  const parsed = new Date(`${today}T00:00:00Z`);
  const base = Number.isNaN(parsed.getTime())
    ? new Date("2000-01-01T00:00:00Z")
    : parsed;
  const last30 = new Date(base.getTime() - 29 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  return {
    month: { from: firstOfMonth(base), to: today },
    "3m": { from: firstOfMonth(base, 2), to: today },
    "6m": { from: firstOfMonth(base, 5), to: today },
    "1y": { from: firstOfMonth(base, 11), to: today },
    custom: { from: last30, to: today },
  };
}
