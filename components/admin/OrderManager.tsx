"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import { Button, Select, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { BookingStatusBadge } from "@/components/admin/StatusBadge";
import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge";
import {
  deleteBooking,
  resetBookingToPending,
  updateBookingStatus,
} from "@/lib/actions/admin/bookings";
import { TOUR_PICKUP_TIMES, pickupTimeLabel } from "@/lib/constants";
import {
  cn,
  formatJamJemput,
  formatRupiah,
  formatTanggal,
  jumlahBayar,
  pickupTimeValue,
  tipeLabel,
} from "@/lib/utils";
import type { Booking, BookingStatus } from "@/types";

export interface AdminBooking extends Booking {
  profiles: { full_name: string | null; phone: string | null } | null;
}

export interface OrderFilters {
  /** Nilai booking.type: "all" | "bus" | "hotel" | "tour". */
  type: string;
  /** "all" | pending | dikonfirmasi | selesai | dibatalkan. */
  status: string;
  /** "all" | salah satu TOUR_PICKUP_TIMES. */
  pickup: string;
}

export interface OrderTypeCounts {
  all: number;
  bus: number;
  hotel: number;
  tour: number;
}

export interface OrderManagerProps {
  /** Pesanan sudah difilter di server sesuai searchParams. */
  bookings: AdminBooking[];
  filters: OrderFilters;
  /** Jumlah seluruh pesanan sebelum filter (untuk info hasil). */
  total: number;
  /** Jumlah per jenis untuk badge/tab di atas tabel. */
  typeCounts: OrderTypeCounts;
}

// Label singkat agar dropdown tidak terpotong di kolom Aksi.
const STATUS_OPTIONS = [
  { label: "Menunggu Bayar", value: "pending" },
  { label: "Dikonfirmasi", value: "dikonfirmasi" },
  { label: "Selesai", value: "selesai" },
  { label: "Dibatalkan", value: "dibatalkan" },
];

const STATUS_FULL_LABEL: Record<string, string> = {
  pending: "Menunggu Pembayaran",
  dikonfirmasi: "Dikonfirmasi",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

const TYPE_TABS = [
  { value: "bus", label: "Bus" },
  { value: "hotel", label: "Hotel" },
  { value: "tour", label: "Tour" },
] as const;

const TANGGAL_OPSI: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
};

function isInconsistent(row: AdminBooking): boolean {
  return (
    (row.status === "dikonfirmasi" || row.status === "selesai") &&
    row.payment_status !== "paid"
  );
}

function searchText(row: AdminBooking): string {
  return [
    row.item_name ?? "",
    row.profiles?.full_name ?? "",
    row.profiles?.phone ?? "",
    row.type,
    tipeLabel(row.type),
    row.payment_status,
    row.payment_method ?? "",
    row.order_id ?? "",
    formatJamJemput(row.pickup_time),
  ]
    .join(" ")
    .toLowerCase();
}

export function OrderManager({
  bookings,
  filters,
  total,
  typeCounts,
}: OrderManagerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [query, setQuery] = React.useState("");
  const [toDelete, setToDelete] = React.useState<AdminBooking | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [savingId, setSavingId] = React.useState<string | null>(null);

  async function run(
    action: () => Promise<{ error?: string; success?: string }>,
  ): Promise<boolean> {
    try {
      const result = await action();
      if (result.error) {
        toast({ title: "Gagal", description: result.error, variant: "error" });
        // Sinkronkan ulang nilai kontrol (mis. dropdown status) dengan server.
        router.refresh();
        return false;
      }
      toast({ title: result.success ?? "Berhasil", variant: "success" });
      router.refresh();
      return true;
    } catch {
      toast({
        title: "Gagal",
        description: "Terjadi kesalahan tak terduga. Coba lagi.",
        variant: "error",
      });
      router.refresh();
      return false;
    }
  }

  /** Filter jenis/status/jam jemput disimpan di query string (server). */
  function updateFilters(next: Partial<OrderFilters>) {
    const type = next.type !== undefined ? next.type : filters.type;
    const status = next.status !== undefined ? next.status : filters.status;
    // Jam jemput hanya relevan untuk tour; dibersihkan saat jenis bukan tour.
    const pickup =
      type === "bus" || type === "hotel"
        ? "all"
        : next.pickup !== undefined
          ? next.pickup
          : filters.pickup;

    const params = new URLSearchParams();
    if (type !== "all" && type) params.set("type", type);
    if (status !== "all" && status) params.set("status", status);
    if (pickup !== "all" && pickup) params.set("pickup", pickup);
    const qs = params.toString();
    router.replace(qs ? `/admin/pesanan?${qs}` : "/admin/pesanan", {
      scroll: false,
    });
  }

  const pickupDisabled = filters.type === "bus" || filters.type === "hotel";

  const hasFilter =
    query.trim() !== "" ||
    filters.type !== "all" ||
    filters.status !== "all" ||
    filters.pickup !== "all";

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((b) => searchText(b).includes(q));
  }, [bookings, query]);

  /** Ringkasan pesanan tour per jam jemput (untuk penjadwalan driver). */
  const pickupSummary = React.useMemo(
    () =>
      TOUR_PICKUP_TIMES.map((time) => ({
        time,
        count: bookings.filter(
          (b) => b.type === "tour" && pickupTimeValue(b.pickup_time) === time,
        ).length,
      })),
    [bookings],
  );

  function resetFilters() {
    setQuery("");
    router.replace("/admin/pesanan", { scroll: false });
  }

  async function changeStatus(row: AdminBooking, next: BookingStatus) {
    if (next === row.status) return;
    setSavingId(row.id);
    await run(() => updateBookingStatus(row.id, next));
    setSavingId(null);
  }

  async function resetStatus(row: AdminBooking) {
    setSavingId(row.id);
    await run(() => resetBookingToPending(row.id));
    setSavingId(null);
  }

  const columns: DataTableColumn<AdminBooking>[] = [
    {
      key: "item",
      header: "Pesanan",
      sortable: true,
      sortValue: (row) => row.item_name ?? "",
      render: (row) => (
        <div className="max-w-[220px]">
          <p
            className="line-clamp-2 font-semibold text-slate-800"
            title={row.item_name ?? undefined}
          >
            {row.item_name ?? "-"}
          </p>
          <p className="text-xs text-slate-400">{tipeLabel(row.type)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Pemesan",
      render: (row) => (
        <div className="max-w-[170px]">
          <p
            className="truncate text-slate-700"
            title={row.profiles?.full_name ?? undefined}
          >
            {row.profiles?.full_name ?? "Pengguna"}
          </p>
          <p className="text-xs text-slate-400">{row.profiles?.phone ?? "-"}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Tanggal",
      sortable: true,
      sortValue: (row) => row.created_at,
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {formatTanggal(row.created_at, TANGGAL_OPSI)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      sortable: true,
      className: "text-right",
      headerClassName: "text-right",
      sortValue: (row) => jumlahBayar(row),
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="font-semibold text-primary">
            {formatRupiah(jumlahBayar(row))}
          </p>
          {row.discount_amount > 0 && (
            <p className="text-[11px] text-primary-700">
              Hemat {formatRupiah(row.discount_amount)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "payment",
      header: "Pembayaran",
      sortable: true,
      sortValue: (row) => row.payment_status,
      render: (row) => (
        <div className="space-y-1 whitespace-nowrap">
          <PaymentStatusBadge status={row.payment_status} />
          {row.payment_method && (
            <p className="text-xs uppercase text-slate-400">
              {row.payment_method.replace("_", " ")}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "pickupTime",
      header: "Jam Jemput",
      sortable: true,
      sortValue: (row) => pickupTimeValue(row.pickup_time) ?? "",
      render: (row) => {
        if (row.type !== "tour") {
          return <span className="text-xs text-slate-400">—</span>;
        }
        const jam = pickupTimeValue(row.pickup_time);
        if (!row.pickup_time) {
          return (
            <span className="inline-flex whitespace-nowrap rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
              Belum dipilih
            </span>
          );
        }
        return (
          <span
            className={cn(
              "whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold",
              jam
                ? "bg-primary-50 text-primary-800"
                : "bg-amber-50 text-amber-700",
            )}
            title={jam ? undefined : "Jam jemput dari data lama"}
          >
            {formatJamJemput(row.pickup_time)}
          </span>
        );
      },
    },
    {
      key: "pickup",
      header: "Titik Jemput",
      render: (row) => {
        if (row.type !== "tour") {
          return <span className="text-xs text-slate-400">—</span>;
        }
        const line =
          [row.pickup_city, row.pickup_address].filter(Boolean).join(" — ") ||
          "-";
        const url =
          row.pickup_lat && row.pickup_lng
            ? `https://www.google.com/maps?q=${row.pickup_lat},${row.pickup_lng}`
            : row.pickup_address && row.pickup_address.length >= 5
              ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(row.pickup_address)}`
              : null;
        return (
          <div className="max-w-[220px] space-y-1">
            <p className="line-clamp-2 text-xs text-slate-700">{line}</p>
            <div className="flex items-center gap-2">
              {row.pickup_address && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        [row.pickup_city, row.pickup_address]
                          .filter(Boolean)
                          .join(" — "),
                      );
                      toast({
                        title: "Tersalin",
                        description: "Alamat berhasil disalin",
                        variant: "success",
                      });
                    } catch {}
                  }}
                  className="text-xs font-medium text-primary hover:text-primary-700"
                >
                  Salin
                </button>
              )}
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-slate-500 hover:text-primary"
                >
                  Buka Maps
                </a>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const inconsistent = isInconsistent(row);
        return (
          <div className="space-y-1">
            <BookingStatusBadge status={row.status} />
            {inconsistent && (
              <p
                className="flex items-center gap-1 text-[11px] font-medium text-amber-600"
                title="Status sudah dikonfirmasi/selesai tetapi pembayaran belum lunas. Kembalikan ke menunggu pembayaran."
              >
                <AlertTriangle className="h-3 w-3 shrink-0" />
                Tidak konsisten
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "terms",
      header: "Persetujuan S&K",
      render: (row) => {
        if (!row.terms_accepted || !row.terms_accepted_at) {
          return <span className="text-xs text-slate-400">Belum disetujui</span>;
        }
        return (
          <div className="space-y-0.5 whitespace-nowrap">
            <p className="text-xs font-medium text-primary">
              {formatTanggal(row.terms_accepted_at, TANGGAL_OPSI)}
            </p>
            <p className="text-[11px] text-slate-400">
              Versi {row.terms_version ?? "-"}
            </p>
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      className: "w-[300px] min-w-[300px] text-right",
      headerClassName: "w-[300px] min-w-[300px] text-right",
      render: (row) => {
        const unpaid = row.payment_status !== "paid";
        const inconsistent = isInconsistent(row);
        const saving = savingId === row.id;
        const options = STATUS_OPTIONS.map((opt) => ({
          ...opt,
          disabled:
            unpaid && (opt.value === "dikonfirmasi" || opt.value === "selesai"),
        }));
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Select
              containerClassName="w-[170px]"
              className="h-9 text-xs"
              aria-label="Ubah status"
              title={
                unpaid
                  ? "Pesanan belum dibayar. Status Dikonfirmasi/Selesai hanya untuk pembayaran lunas."
                  : `Status saat ini: ${STATUS_FULL_LABEL[row.status] ?? row.status}`
              }
              options={options}
              value={row.status}
              disabled={saving}
              onChange={(e) =>
                void changeStatus(row, e.target.value as BookingStatus)
              }
            />
            {inconsistent && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                title="Kembalikan ke Menunggu Pembayaran"
                aria-label="Kembalikan ke menunggu pembayaran"
                disabled={saving}
                onClick={() => void resetStatus(row)}
              >
                <RotateCcw className="h-4 w-4 text-amber-600" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              title="Hapus pesanan"
              aria-label="Hapus pesanan"
              disabled={saving || busy}
              onClick={() => setToDelete(row)}
            >
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        );
      },
    },
  ];

  const deleteIsPaid = toDelete?.payment_status === "paid";

  return (
    <>
      <div className="space-y-4">
        {/* Badge/tab jumlah per jenis */}
        <div className="flex flex-wrap gap-2" aria-label="Filter jenis pesanan">
          {[
            { value: "all", label: "Semua jenis", count: typeCounts.all },
            ...TYPE_TABS.map((tab) => ({
              value: tab.value,
              label: tab.label,
              count:
                tab.value === "bus"
                  ? typeCounts.bus
                  : tab.value === "hotel"
                    ? typeCounts.hotel
                    : typeCounts.tour,
            })),
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={filters.type === tab.value}
              onClick={() => updateFilters({ type: tab.value })}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                filters.type === tab.value
                  ? "border-primary bg-primary text-white shadow-sm"
                  : "border-primary-100 bg-white text-primary-800 hover:border-primary/40 hover:bg-primary-50",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "ml-2 rounded-full px-1.5 py-0.5 text-[11px]",
                  filters.type === tab.value
                    ? "bg-white/20 text-white"
                    : "bg-primary-50 text-primary-800",
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
          <p>
            {hasFilter
              ? `${rows.length} dari ${total} pesanan`
              : `${total} pesanan`}
          </p>
          {hasFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-primary/40 hover:text-primary"
            >
              Reset filter
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-primary-100 bg-primary-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-primary-900">
                Jadwal penjemputan tour
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Ringkasan jumlah pesanan per jam jemput untuk penjadwalan driver.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {pickupSummary.map(({ time, count }) => (
                <button
                  key={time}
                  type="button"
                  disabled={pickupDisabled}
                  onClick={() =>
                    updateFilters({
                      pickup: filters.pickup === time ? "all" : time,
                    })
                  }
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left transition",
                    pickupDisabled && "cursor-not-allowed opacity-50",
                    filters.pickup === time
                      ? "border-primary bg-white shadow-sm"
                      : "border-transparent bg-white/70 hover:border-primary/40",
                  )}
                >
                  <span className="block text-xs font-semibold text-primary-800">
                    {pickupTimeLabel(time)}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {count} pesanan
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari pesanan atau pemesan..."
          searchValue={query}
          onSearchChange={setQuery}
          topBarClassName="flex flex-col gap-3 lg:flex-row lg:items-center"
          searchWrapperClassName="w-full lg:min-w-0 lg:flex-1"
          minWidthClassName="min-w-[1200px]"
          stickyLastColumn
          emptyTitle={
            hasFilter ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan"
          }
          emptyDescription={
            hasFilter
              ? "Coba ubah kata kunci atau reset filter."
              : "Pesanan pelanggan akan tampil di sini."
          }
          toolbar={
            <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:w-auto lg:shrink-0">
              <Select
                containerClassName="w-full lg:w-[180px]"
                aria-label="Filter status"
                options={[
                  { label: "Semua status", value: "all" },
                  ...STATUS_OPTIONS,
                ]}
                value={filters.status}
                onChange={(e) => updateFilters({ status: e.target.value })}
              />
              <Select
                containerClassName="w-full lg:w-[180px]"
                aria-label="Filter jam jemput"
                disabled={pickupDisabled}
                title={
                  pickupDisabled
                    ? "Jam jemput hanya berlaku untuk pesanan tour."
                    : undefined
                }
                options={[
                  { label: "Semua jam jemput", value: "all" },
                  ...TOUR_PICKUP_TIMES.map((time) => ({
                    label: pickupTimeLabel(time),
                    value: time,
                  })),
                ]}
                value={filters.pickup}
                onChange={(e) => updateFilters({ pickup: e.target.value })}
              />
            </div>
          }
        />
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          const target = toDelete;
          setBusy(true);
          const ok = await run(() => deleteBooking(target.id));
          setBusy(false);
          if (ok) setToDelete(null);
        }}
        loading={busy}
        title="Hapus Pesanan"
        description={
          deleteIsPaid
            ? `Pesanan "${toDelete?.item_name ?? ""}" sudah LUNAS. Sebaiknya batalkan atau proses refund, bukan menghapus, agar riwayat pembayaran tetap utuh. Ulasan terkait juga akan terhapus bila Anda tetap menghapus.`
            : `Hapus pesanan "${toDelete?.item_name ?? ""}"? Ulasan terkait juga akan terhapus.`
        }
        confirmLabel={deleteIsPaid ? "Tetap hapus" : "Ya, hapus"}
      />
    </>
  );
}
