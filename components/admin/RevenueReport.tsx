"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import {
  BadgePercent,
  Banknote,
  Calculator,
  Coins,
  FileSpreadsheet,
  FileText,
  ReceiptText,
  Search,
  Undo2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AdminRingkasanSkeleton } from "@/components/admin/AdminSkeleton";
import { StatCard, type StatComparison } from "@/components/admin/StatCard";
import { Button, Input, useToast } from "@/components/ui";
import { changePercent, monthLabelShort } from "@/lib/revenue";
import {
  dailyLabel,
  EMPTY_REPORT,
  EMPTY_TRANSACTIONS,
  parseRevenueReport,
  parseRevenueTransactions,
  type RevenueReport as ReportData,
  type RevenueTransactions,
  type RevenueType,
} from "@/lib/revenue-report";
import {
  REVENUE_PERIOD_LABELS,
  type RevenuePeriod,
  type RevenuePresets,
} from "@/lib/revenue-periods";
import { cn, formatRupiah, formatTanggal, tipeLabel } from "@/lib/utils";

const TYPE_TABS: { value: RevenueType; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "bus", label: "Bus" },
  { value: "hotel", label: "Hotel" },
  { value: "tour", label: "Tour" },
];

const PAGE_SIZE = 10;

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Request gagal");
  return (await response.json()) as T;
}

function Panel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-slate-200 bg-white p-5",
        className,
      )}
    >
      <div className="mb-4">
        <h2 className="font-semibold text-slate-800">{title}</h2>
        {description && (
          <p className="mt-0.5 text-xs text-slate-400">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function EmptyData() {
  return (
    <div className="rounded-2xl border border-dashed border-primary-100 bg-primary-50/40 px-5 py-14 text-center">
      <p className="text-sm font-semibold text-primary-900">
        Belum ada pendapatan pada periode ini
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Ubah periode atau jenis pesanan, atau cek kembali setelah ada pembayaran
        lunas.
      </p>
    </div>
  );
}

function SimpleTable({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-100">
      <table className="w-full min-w-[520px] text-left text-xs">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wide text-slate-500">
            {headers.map((header) => (
              <th key={header} className="px-3 py-2.5 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">{children}</tbody>
      </table>
    </div>
  );
}

function comparison(percent: number | null): StatComparison {
  return { percent, label: "vs periode sebelumnya" };
}

export function RevenueReport({ presets }: { presets: RevenuePresets }) {
  const { toast } = useToast();
  const [exporting, setExporting] = React.useState<"xlsx" | "csv" | null>(null);
  const [period, setPeriod] = React.useState<RevenuePeriod>("month");
  const [type, setType] = React.useState<RevenueType>("all");
  const [customFrom, setCustomFrom] = React.useState(presets.custom.from);
  const [customTo, setCustomTo] = React.useState(presets.custom.to);

  const range =
    period === "custom"
      ? { from: customFrom, to: customTo }
      : presets[period];

  const reportKey = `${range.from}|${range.to}|${type}`;

  const [report, setReport] = React.useState<ReportData | null>(null);
  const [loadedReportKey, setLoadedReportKey] = React.useState("");
  const [reportError, setReportError] = React.useState<string | null>(null);
  const reportLoading = loadedReportKey !== reportKey;

  const [transactions, setTransactions] =
    React.useState<RevenueTransactions>(EMPTY_TRANSACTIONS);
  const [loadedTxKey, setLoadedTxKey] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const txKey = `${reportKey}|${page}|${search}`;
  const txLoading = loadedTxKey !== txKey;

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  React.useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      from: range.from,
      to: range.to,
      type,
    });
    getJson<unknown>(`/api/admin/revenue/report?${params}`, controller.signal)
      .then((json) => {
        if (controller.signal.aborted) return;
        setReport(parseRevenueReport(json));
        setReportError(null);
        setLoadedReportKey(reportKey);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setReportError("Gagal memuat laporan pendapatan.");
        setLoadedReportKey(reportKey);
      });
    return () => controller.abort();
  }, [range.from, range.to, type, reportKey]);

  React.useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      from: range.from,
      to: range.to,
      type,
      page: String(page),
      pageSize: String(PAGE_SIZE),
      search,
    });
    getJson<unknown>(
      `/api/admin/revenue/transactions?${params}`,
      controller.signal,
    )
      .then((json) => {
        if (controller.signal.aborted) return;
        setTransactions(parseRevenueTransactions(json));
        setLoadedTxKey(txKey);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setTransactions(EMPTY_TRANSACTIONS);
        setLoadedTxKey(txKey);
      });
    return () => controller.abort();
  }, [range.from, range.to, type, page, search, txKey]);

  const summary = report?.summary ?? EMPTY_REPORT.summary;
  const hasData = summary.total > 0 || summary.orders > 0;
  const totalPages = Math.max(1, Math.ceil(transactions.total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  async function downloadReport(format: "xlsx" | "csv") {
    setExporting(format);
    try {
      const params = new URLSearchParams({
        from: range.from,
        to: range.to,
        type,
        search,
        format,
      });
      const response = await fetch(`/api/admin/revenue/export?${params}`);
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? "Gagal mengunduh laporan.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `pendapatan-${range.from}_${range.to}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast({
        title: "Berhasil",
        description: `Laporan ${format.toUpperCase()} berhasil diunduh.`,
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Gagal mengunduh laporan",
        description:
          error instanceof Error ? error.message : "Silakan coba lagi.",
        variant: "error",
      });
    } finally {
      setExporting(null);
    }
  }

  const monthlyData = (report?.months ?? []).map((m) => ({
    label: monthLabelShort(m.month),
    Bus: m.bus,
    Hotel: m.hotel,
    Tour: m.tour,
  }));
  const dailyData = (report?.daily ?? []).map((d) => ({
    label: dailyLabel(d.date),
    total: d.total,
  }));

  const cards: {
    label: string;
    value: string;
    hint?: string;
    percent: number | null;
    icon: LucideIcon;
  }[] = [
    {
      label: "Total Pendapatan",
      value: formatRupiah(summary.total),
      hint: "Pesanan lunas sebelum refund",
      percent: changePercent(summary.total, summary.previousTotal),
      icon: Coins,
    },
    {
      label: "Jumlah Pesanan Terbayar",
      value: String(summary.orders),
      hint: "payment_status = paid",
      percent: changePercent(summary.orders, summary.previousOrders),
      icon: ReceiptText,
    },
    {
      label: "Rata-rata Nilai Pesanan",
      value: formatRupiah(summary.avgOrder),
      hint: "Total ÷ pesanan terbayar",
      percent: changePercent(summary.avgOrder, summary.previousAvgOrder),
      icon: Calculator,
    },
    {
      label: "Total Diskon Diberikan",
      value: formatRupiah(summary.discountTotal),
      hint: "Potongan pada pesanan lunas",
      percent: changePercent(
        summary.discountTotal,
        summary.previousDiscountTotal,
      ),
      icon: BadgePercent,
    },
    {
      label: "Total Refund",
      value: formatRupiah(summary.refundTotal),
      hint: "Refund status selesai",
      percent: changePercent(summary.refundTotal, summary.previousRefundTotal),
      icon: Undo2,
    },
    {
      label: "Pendapatan Bersih",
      value: formatRupiah(summary.net),
      hint: "Total pendapatan − refund",
      percent: changePercent(summary.net, summary.previousNet),
      icon: Banknote,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Filter periode & jenis */}
      <section className="space-y-4 rounded-2xl border border-primary-100 bg-primary-50/50 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary-800">
            Periode
          </span>
          <div
            className="inline-flex flex-wrap gap-1 rounded-xl border border-primary-100 bg-white p-1"
            role="tablist"
            aria-label="Periode laporan pendapatan"
          >
            {REVENUE_PERIOD_LABELS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={period === option.value}
                onClick={() => {
                  setPeriod(option.value);
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  period === option.value
                    ? "bg-primary text-white shadow-sm"
                    : "text-primary-800 hover:bg-primary-50",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-slate-500">
            {formatTanggal(range.from, { timeZone: "Asia/Jakarta" })} —{" "}
            {formatTanggal(range.to, { timeZone: "Asia/Jakarta" })}
          </span>
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600">
              Dari
              <input
                type="date"
                value={customFrom}
                max={customTo}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setPage(1);
                }}
                className="ml-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Sampai
              <input
                type="date"
                value={customTo}
                min={customFrom}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setPage(1);
                }}
                className="ml-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary-800">
            Jenis
          </span>
          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-primary-100 bg-white p-1">
            {TYPE_TABS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={type === option.value}
                onClick={() => {
                  setType(option.value);
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  type === option.value
                    ? "bg-primary text-white shadow-sm"
                    : "text-primary-800 hover:bg-primary-50",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {reportError && (
        <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
          {reportError}
        </div>
      )}

      {reportLoading && !report ? (
        <AdminRingkasanSkeleton />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <StatCard
                key={card.label}
                label={card.label}
                value={card.value}
                hint={card.hint}
                comparison={comparison(card.percent)}
                icon={card.icon}
                tone="success"
              />
            ))}
          </div>

          {!hasData ? (
            <EmptyData />
          ) : (
            <>
              <div className="grid gap-6 xl:grid-cols-2">
                <Panel
                  title="Pendapatan per Bulan"
                  description="Batang bertumpuk per jenis Bus, Hotel, dan Tour"
                >
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={monthlyData}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          width={70}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          tickFormatter={(value: number) =>
                            value >= 1_000_000
                              ? `${(value / 1_000_000).toFixed(1)}jt`
                              : value >= 1_000
                                ? `${Math.round(value / 1_000)}rb`
                                : String(value)
                          }
                        />
                        <Tooltip
                          formatter={(value: unknown) => formatRupiah(Number(value))}
                          contentStyle={{
                            borderRadius: "0.75rem",
                            border: "1px solid #e2e8f0",
                            fontSize: "0.75rem",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "0.75rem" }} />
                        <Bar dataKey="Bus" stackId="jenis" fill="#065f46" />
                        <Bar dataKey="Hotel" stackId="jenis" fill="#059669" />
                        <Bar
                          dataKey="Tour"
                          stackId="jenis"
                          fill="#84cc16"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>

                {dailyData.length > 0 && (
                  <Panel
                    title="Tren Harian"
                    description="Pendapatan per hari untuk periode pendek"
                  >
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={dailyData}
                          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="revenueDailyFill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor="#047857"
                                stopOpacity={0.35}
                              />
                              <stop
                                offset="95%"
                                stopColor="#047857"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tickLine={false}
                            axisLine={false}
                            tick={{ fontSize: 11, fill: "#64748b" }}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            width={70}
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            tickFormatter={(value: number) =>
                              value >= 1_000_000
                                ? `${(value / 1_000_000).toFixed(1)}jt`
                                : value >= 1_000
                                  ? `${Math.round(value / 1_000)}rb`
                                  : String(value)
                            }
                          />
                          <Tooltip
                            formatter={(value: unknown) =>
                              formatRupiah(Number(value))
                            }
                            contentStyle={{
                              borderRadius: "0.75rem",
                              border: "1px solid #e2e8f0",
                              fontSize: "0.75rem",
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="total"
                            stroke="#047857"
                            strokeWidth={2}
                            fill="url(#revenueDailyFill)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </Panel>
                )}
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <Panel title="Rincian per Bulan">
                  <SimpleTable
                    headers={[
                      "Bulan",
                      "Pendapatan",
                      "Pesanan",
                      "Diskon",
                      "Refund",
                      "Bersih",
                    ]}
                  >
                    {(report?.months ?? []).map((m) => (
                      <tr key={m.month} className="text-slate-600">
                        <td className="whitespace-nowrap px-3 py-2 font-medium">
                          {monthLabelShort(m.month)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(m.total)}
                        </td>
                        <td className="px-3 py-2">{m.orders}</td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(m.discount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(m.refund)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary">
                          {formatRupiah(m.net)}
                        </td>
                      </tr>
                    ))}
                  </SimpleTable>
                </Panel>

                <Panel title="Rincian per Jenis">
                  <SimpleTable
                    headers={[
                      "Jenis",
                      "Pendapatan",
                      "Pesanan",
                      "Diskon",
                      "Refund",
                      "Bersih",
                    ]}
                  >
                    {(report?.types ?? []).map((t) => (
                      <tr key={t.type} className="text-slate-600">
                        <td className="whitespace-nowrap px-3 py-2 font-medium">
                          {tipeLabel(t.type)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(t.total)}
                        </td>
                        <td className="px-3 py-2">{t.orders}</td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(t.discount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(t.refund)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary">
                          {formatRupiah(t.net)}
                        </td>
                      </tr>
                    ))}
                  </SimpleTable>
                </Panel>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <Panel title="Top 5 Layanan Terlaris">
                  <SimpleTable headers={["Layanan", "Jenis", "Pesanan", "Pendapatan"]}>
                    {(report?.topServices ?? []).map((s, index) => (
                      <tr key={`${s.type}-${s.name}-${index}`} className="text-slate-600">
                        <td className="px-3 py-2 font-medium">{s.name}</td>
                        <td className="px-3 py-2">{tipeLabel(s.type)}</td>
                        <td className="px-3 py-2">{s.orders}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary">
                          {formatRupiah(s.total)}
                        </td>
                      </tr>
                    ))}
                  </SimpleTable>
                </Panel>

                <Panel title="Top Kode Promo Dipakai">
                  <SimpleTable headers={["Kode", "Pesanan", "Pendapatan"]}>
                    {(report?.topPromos ?? []).map((p) => (
                      <tr key={p.code} className="text-slate-600">
                        <td className="px-3 py-2 font-medium">{p.code}</td>
                        <td className="px-3 py-2">{p.orders}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary">
                          {formatRupiah(p.total)}
                        </td>
                      </tr>
                    ))}
                  </SimpleTable>
                </Panel>

                <Panel
                  title="Pendapatan per Metode Pembayaran"
                  description="Informasi saja — tidak dipakai sebagai filter"
                >
                  <SimpleTable headers={["Metode", "Pesanan", "Pendapatan"]}>
                    {(report?.paymentMethods ?? []).map((p) => (
                      <tr key={p.method} className="text-slate-600">
                        <td className="px-3 py-2 font-medium capitalize">
                          {p.method.replace("_", " ")}
                        </td>
                        <td className="px-3 py-2">{p.orders}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary">
                          {formatRupiah(p.total)}
                        </td>
                      </tr>
                    ))}
                  </SimpleTable>
                </Panel>
              </div>
            </>
          )}

          {/* Transaksi terbayar */}
          <Panel
            title="Transaksi Terbayar"
            description="Daftar pesanan lunas sesuai periode & jenis terpilih"
          >
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-full sm:max-w-xs">
                <Input
                  icon={Search}
                  placeholder="Cari kode, layanan, atau pemesan..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  aria-label="Cari transaksi"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-primary/40 text-primary hover:bg-primary-50"
                  disabled={exporting !== null}
                  onClick={() => void downloadReport("xlsx")}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  {exporting === "xlsx" ? "Menyiapkan XLSX..." : "Unduh XLSX"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-primary/40 text-primary hover:bg-primary-50"
                  disabled={exporting !== null}
                  onClick={() => void downloadReport("csv")}
                >
                  <FileText className="h-4 w-4" />
                  {exporting === "csv" ? "Menyiapkan CSV..." : "Unduh CSV"}
                </Button>
              </div>
            </div>

            {txLoading ? (
              <div className="h-64 animate-pulse rounded-xl bg-primary-50/50" />
            ) : transactions.rows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-primary-100 bg-primary-50/40 px-4 py-10 text-center text-sm text-slate-500">
                Tidak ada transaksi yang cocok.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full min-w-[1000px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wide text-slate-500">
                      {[
                        "Kode Pesanan",
                        "Tanggal Bayar",
                        "Pemesan",
                        "Jenis",
                        "Layanan",
                        "Total",
                        "Diskon",
                        "Metode",
                      ].map((header) => (
                        <th key={header} className="px-3 py-2.5 font-semibold">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {transactions.rows.map((row) => (
                      <tr key={row.id} className="text-slate-600">
                        <td className="whitespace-nowrap px-3 py-2 font-medium">
                          {row.orderId}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatTanggal(row.paidAt, {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            timeZone: "Asia/Jakarta",
                          })}
                        </td>
                        <td className="px-3 py-2">{row.customer}</td>
                        <td className="px-3 py-2">{tipeLabel(row.type)}</td>
                        <td className="max-w-[220px] truncate px-3 py-2" title={row.itemName}>
                          {row.itemName}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold text-primary">
                          {formatRupiah(row.amount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatRupiah(row.discount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 capitalize">
                          {row.paymentMethod.replace("_", " ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                {transactions.total > 0
                  ? `Menampilkan ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, transactions.total)} dari ${transactions.total} transaksi`
                  : "0 transaksi"}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1 || txLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </Button>
                <span className="px-1">
                  {safePage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages || txLoading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
