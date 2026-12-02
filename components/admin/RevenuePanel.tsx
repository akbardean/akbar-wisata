"use client";

import * as React from "react";
import { cn, formatRupiah } from "@/lib/utils";
import {
  monthLabelLong,
  monthLabelShort,
  summaryHasData,
  type RevenueSummary,
} from "@/lib/revenue";
import { RevenueChart, type RevenuePoint } from "@/components/admin/RevenueChart";

type Period = 6 | 12;

const PERIODS: { value: Period; label: string }[] = [
  { value: 6, label: "6 Bulan" },
  { value: 12, label: "1 Tahun" },
];

export function RevenuePanel({
  sixMonths,
  twelveMonths,
}: {
  sixMonths: RevenueSummary;
  twelveMonths: RevenueSummary;
}) {
  const [period, setPeriod] = React.useState<Period>(6);
  const summary = period === 6 ? sixMonths : twelveMonths;
  const hasData = summaryHasData(summary);

  const points: RevenuePoint[] = React.useMemo(
    () =>
      summary.months.map((m) => ({
        label: monthLabelShort(m.month),
        revenue: m.total,
      })),
    [summary.months],
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-800">Pendapatan per Bulan</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Pesanan lunas · tidak dibatalkan · bukan refund selesai (WIB)
          </p>
        </div>
        <div
          className="inline-flex rounded-xl border border-primary-100 bg-primary-50/60 p-1"
          role="tablist"
          aria-label="Periode grafik pendapatan"
        >
          {PERIODS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={period === option.value}
              onClick={() => setPeriod(option.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                period === option.value
                  ? "bg-primary text-white shadow-sm"
                  : "text-primary-800 hover:bg-white",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {hasData ? (
        <RevenueChart data={points} />
      ) : (
        <div className="rounded-2xl border border-dashed border-primary-100 bg-primary-50/40 px-5 py-12 text-center">
          <p className="text-sm font-semibold text-primary-900">
            Belum ada pendapatan pada periode ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Data akan muncul setelah pesanan dibayar (payment_status = paid).
          </p>
        </div>
      )}

      <div className="mt-6">
        <h3 className="mb-2 text-sm font-semibold text-slate-800">
          Rincian per Jenis
        </h3>
        {!hasData ? (
          <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
            Tidak ada rincian untuk ditampilkan.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2.5 font-semibold">Bulan</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Bus</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Hotel</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Tour</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Pesanan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {summary.months.map((m) => (
                  <tr key={m.month} className="text-slate-600">
                    <td className="whitespace-nowrap px-3 py-2 font-medium">
                      {monthLabelLong(m.month)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {formatRupiah(m.bus)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {formatRupiah(m.hotel)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {formatRupiah(m.tour)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-semibold text-primary">
                      {formatRupiah(m.total)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {m.orders}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-primary-100 bg-primary-50/60 font-semibold text-primary-900">
                  <td className="px-3 py-2.5">Total periode</td>
                  <td className="px-3 py-2.5 text-right">
                    {formatRupiah(
                      summary.months.reduce((acc, m) => acc + m.bus, 0),
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {formatRupiah(
                      summary.months.reduce((acc, m) => acc + m.hotel, 0),
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {formatRupiah(
                      summary.months.reduce((acc, m) => acc + m.tour, 0),
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {formatRupiah(summary.total)}
                  </td>
                  <td className="px-3 py-2.5 text-right">{summary.orders}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
