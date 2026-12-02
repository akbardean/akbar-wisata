/**
 * Tipe & parser untuk hasil RPC `admin_revenue_report` dan
 * `admin_revenue_transactions` (migrasi 0022). Keduanya mengembalikan jsonb.
 */

export type RevenueType = "all" | "bus" | "hotel" | "tour";

export interface RevenueSummaryReport {
  total: number;
  orders: number;
  avgOrder: number;
  discountTotal: number;
  refundTotal: number;
  net: number;
  previousTotal: number;
  previousOrders: number;
  previousAvgOrder: number;
  previousDiscountTotal: number;
  previousRefundTotal: number;
  previousNet: number;
}

export interface RevenueMonthRow {
  month: string;
  bus: number;
  hotel: number;
  tour: number;
  total: number;
  orders: number;
  discount: number;
  refund: number;
  net: number;
}

export interface RevenueDayRow {
  date: string;
  bus: number;
  hotel: number;
  tour: number;
  total: number;
  orders: number;
}

export interface RevenueTypeRow {
  type: string;
  total: number;
  orders: number;
  discount: number;
  refund: number;
  net: number;
}

export interface TopServiceRow {
  type: string;
  name: string;
  total: number;
  orders: number;
}

export interface TopPromoRow {
  code: string;
  total: number;
  orders: number;
}

export interface PaymentMethodRow {
  method: string;
  total: number;
  orders: number;
}

export interface RevenueReport {
  summary: RevenueSummaryReport;
  months: RevenueMonthRow[];
  daily: RevenueDayRow[];
  types: RevenueTypeRow[];
  topServices: TopServiceRow[];
  topPromos: TopPromoRow[];
  paymentMethods: PaymentMethodRow[];
}

export interface RevenueTransaction {
  id: string;
  orderId: string;
  paidAt: string;
  customer: string;
  type: string;
  itemName: string;
  amount: number;
  discount: number;
  paymentMethod: string;
  refundStatus: string;
}

export interface RevenueTransactions {
  total: number;
  rows: RevenueTransaction[];
}

export const EMPTY_REPORT: RevenueReport = {
  summary: {
    total: 0,
    orders: 0,
    avgOrder: 0,
    discountTotal: 0,
    refundTotal: 0,
    net: 0,
    previousTotal: 0,
    previousOrders: 0,
    previousAvgOrder: 0,
    previousDiscountTotal: 0,
    previousRefundTotal: 0,
    previousNet: 0,
  },
  months: [],
  daily: [],
  types: [],
  topServices: [],
  topPromos: [],
  paymentMethods: [],
};

export const EMPTY_TRANSACTIONS: RevenueTransactions = { total: 0, rows: [] };

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function arr(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => Boolean(item));
}

export function parseRevenueReport(value: unknown): RevenueReport {
  if (!value || typeof value !== "object") return EMPTY_REPORT;
  const raw = value as Record<string, unknown>;
  const s = (raw.summary ?? {}) as Record<string, unknown>;

  return {
    summary: {
      total: num(s.total),
      orders: num(s.orders),
      avgOrder: num(s.avg_order),
      discountTotal: num(s.discount_total),
      refundTotal: num(s.refund_total),
      net: num(s.net),
      previousTotal: num(s.previous_total),
      previousOrders: num(s.previous_orders),
      previousAvgOrder: num(s.previous_avg_order),
      previousDiscountTotal: num(s.previous_discount_total),
      previousRefundTotal: num(s.previous_refund_total),
      previousNet: num(s.previous_net),
    },
    months: arr(raw.months).map((m) => ({
      month: text(m.month),
      bus: num(m.bus),
      hotel: num(m.hotel),
      tour: num(m.tour),
      total: num(m.total),
      orders: num(m.orders),
      discount: num(m.discount),
      refund: num(m.refund),
      net: num(m.net),
    })),
    daily: arr(raw.daily).map((d) => ({
      date: text(d.date),
      bus: num(d.bus),
      hotel: num(d.hotel),
      tour: num(d.tour),
      total: num(d.total),
      orders: num(d.orders),
    })),
    types: arr(raw.types).map((t) => ({
      type: text(t.type),
      total: num(t.total),
      orders: num(t.orders),
      discount: num(t.discount),
      refund: num(t.refund),
      net: num(t.net),
    })),
    topServices: arr(raw.top_services).map((t) => ({
      type: text(t.type),
      name: text(t.name),
      total: num(t.total),
      orders: num(t.orders),
    })),
    topPromos: arr(raw.top_promos).map((t) => ({
      code: text(t.code),
      total: num(t.total),
      orders: num(t.orders),
    })),
    paymentMethods: arr(raw.payment_methods).map((t) => ({
      method: text(t.method),
      total: num(t.total),
      orders: num(t.orders),
    })),
  };
}

export function parseRevenueTransactions(value: unknown): RevenueTransactions {
  if (!value || typeof value !== "object") return EMPTY_TRANSACTIONS;
  const raw = value as Record<string, unknown>;
  return {
    total: num(raw.total),
    rows: arr(raw.rows).map((r) => ({
      id: text(r.id),
      orderId: text(r.order_id),
      paidAt: text(r.paid_at),
      customer: text(r.customer),
      type: text(r.type),
      itemName: text(r.item_name),
      amount: num(r.amount),
      discount: num(r.discount),
      paymentMethod: text(r.payment_method),
      refundStatus: text(r.refund_status),
    })),
  };
}

/** Label tanggal harian Indonesia, mis. "26 Nov". */
export function dailyLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
