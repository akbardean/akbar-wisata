"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { Button, Select, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { RatingStars } from "@/components/admin/RatingStars";
import {
  deleteReview,
  toggleReviewVisibility,
} from "@/lib/actions/admin/reviews";
import { formatTanggal, tipeLabel } from "@/lib/utils";
import type { Review } from "@/types";

export interface AdminReview extends Review {
  profiles: { full_name: string | null } | null;
}

const TYPE_OPTIONS = [
  { label: "Semua tipe", value: "all" },
  { label: "Bus", value: "bus" },
  { label: "Hotel", value: "hotel" },
  { label: "Tour", value: "tour" },
];

export function ReviewManager({ reviews }: { reviews: AdminReview[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [toDelete, setToDelete] = React.useState<AdminReview | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function run(action: () => Promise<{ error?: string; success?: string }>) {
    const result = await action();
    if (result.error) {
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return false;
    }
    toast({ title: result.success ?? "Berhasil", variant: "success" });
    router.refresh();
    return true;
  }

  const rows = React.useMemo(
    () =>
      typeFilter === "all"
        ? reviews
        : reviews.filter((r) => r.type === typeFilter),
    [reviews, typeFilter],
  );

  const columns: DataTableColumn<AdminReview>[] = [
    {
      key: "user",
      header: "Pengguna",
      sortable: true,
      sortValue: (row) => row.profiles?.full_name ?? "",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">
            {row.profiles?.full_name ?? "Pengguna"}
          </p>
          <p className="text-xs text-slate-400">{tipeLabel(row.type)}</p>
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      sortable: true,
      sortValue: (row) => row.rating,
      render: (row) => <RatingStars value={row.rating} size="sm" />,
    },
    {
      key: "comment",
      header: "Komentar",
      render: (row) => (
        <p className="max-w-xs text-sm text-slate-600">{row.comment ?? "-"}</p>
      ),
    },
    {
      key: "date",
      header: "Tanggal",
      sortable: true,
      sortValue: (row) => row.created_at,
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatTanggal(row.created_at)}
        </span>
      ),
    },
    {
      key: "visible",
      header: "Status",
      render: (row) => <ActiveBadge active={row.is_visible} />,
    },
    {
      key: "actions",
      header: "Aksi",
      className: "text-right",
      headerClassName: "text-right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            title={row.is_visible ? "Sembunyikan" : "Tampilkan"}
            onClick={() =>
              run(() => toggleReviewVisibility(row.id, !row.is_visible))
            }
          >
            {row.is_visible ? (
              <EyeOff className="h-4 w-4 text-amber-600" />
            ) : (
              <Eye className="h-4 w-4 text-primary" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Hapus"
            onClick={() => setToDelete(row)}
          >
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Ulasan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Moderasi ulasan pelanggan sebelum ditampilkan di situs.
          </p>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari ulasan atau nama pengguna..."
          getSearchText={(row) =>
            `${row.profiles?.full_name ?? ""} ${row.comment ?? ""}`
          }
          emptyTitle="Belum ada ulasan"
          toolbar={
            <Select
              className="h-10 w-44"
              aria-label="Filter tipe"
              options={TYPE_OPTIONS}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            />
          }
        />
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setBusy(true);
          const ok = await run(() => deleteReview(toDelete.id));
          setBusy(false);
          if (ok) setToDelete(null);
        }}
        loading={busy}
        title="Hapus Ulasan"
        description="Ulasan yang dihapus tidak dapat dikembalikan."
      />
    </>
  );
}
