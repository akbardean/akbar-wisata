import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatComparison {
  /** Persen perubahan terhadap periode sebelumnya; null = tidak ada basis. */
  percent: number | null;
  /** Teks penjelas periode pembanding, mis. "vs 6 bulan sebelumnya". */
  label?: string;
}

export function StatCard({
  label,
  value,
  hint,
  comparison,
  link,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string;
  hint?: string;
  comparison?: StatComparison;
  link?: { href: string; label?: string };
  icon: LucideIcon;
  tone?: "primary" | "success" | "warning" | "info";
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary-50 text-primary",
    success: "bg-green-50 text-green-700",
    warning: "bg-amber-50 text-amber-700",
    info: "bg-sky-50 text-sky-700",
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 truncate text-2xl font-bold text-slate-900">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
          {comparison && (
            <p
              className={cn(
                "mt-1 text-xs font-semibold",
                comparison.percent === null
                  ? "text-slate-400"
                  : comparison.percent >= 0
                    ? "text-emerald-700"
                    : "text-red-600",
              )}
              title="Perbandingan dengan periode sebelumnya"
            >
              {comparison.percent === null
                ? `Belum ada data ${comparison.label ?? "sebelumnya"}`
                : `${comparison.percent >= 0 ? "↑" : "↓"} ${Math.abs(comparison.percent)
                    .toFixed(1)
                    .replace(".", ",")}% ${comparison.label ?? "vs periode sebelumnya"}`}
            </p>
          )}
          {link && (
            <Link
              href={link.href}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary transition hover:text-primary-700 hover:underline"
            >
              {link.label ?? "Lihat rincian"} <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            tones[tone],
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}
