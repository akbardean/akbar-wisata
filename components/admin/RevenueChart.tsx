"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRupiah } from "@/lib/utils";

export interface RevenuePoint {
  label: string;
  revenue: number;
}

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  if (data.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-400">
        Belum ada data pendapatan.
      </p>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#047857" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#047857" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "#64748b" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={70}
            tick={{ fontSize: 12, fill: "#64748b" }}
            tickFormatter={(value) =>
              Number(value) >= 1_000_000
                ? `${(Number(value) / 1_000_000).toFixed(1)}jt`
                : Number(value) >= 1_000
                  ? `${(Number(value) / 1_000).toFixed(0)}rb`
                  : `${value}`
            }
          />
          <Tooltip
            formatter={(value) => [formatRupiah(Number(value)), "Pendapatan"]}
            contentStyle={{
              borderRadius: "0.75rem",
              border: "1px solid #e2e8f0",
              fontSize: "0.75rem",
            }}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#047857"
            strokeWidth={2}
            fill="url(#revenueFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
