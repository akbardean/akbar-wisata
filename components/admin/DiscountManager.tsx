"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FormModal } from "@/components/admin/FormModal";
import { DiscountStatusBadge } from "@/components/admin/StatusBadge";
import { DiscountForm } from "@/components/admin/forms/DiscountForm";
import {
  deleteDiscount,
  toggleDiscount,
} from "@/lib/actions/admin/discounts";
import { discountStatus, formatTanggal, tipeLabel } from "@/lib/utils";
import type { Discount } from "@/types";

function valueLabel(discount: Discount): string {
  return discount.type === "percent"
    ? `${discount.value}%`
    : `Rp${discount.value.toLocaleString("id-ID")}`;
}

export function DiscountManager({ discounts }: { discounts: Discount[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Discount | null>(null);
  const [toDelete, setToDelete] = React.useState<Discount | null>(null);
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

  const columns: DataTableColumn<Discount>[] = [
    {
      key: "name",
      header: "Diskon",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">{row.name}</p>
          <p className="text-xs text-slate-400">
            {row.code ? `Kode: ${row.code}` : "Tanpa kode (otomatis)"}
          </p>
        </div>
      ),
    },
    {
      key: "value",
      header: "Besar",
      render: (row) => (
        <span className="font-semibold text-primary">{valueLabel(row)}</span>
      ),
    },
    {
      key: "applies_to",
      header: "Berlaku",
      render: (row) => (
        <span className="text-slate-600">
          {row.applies_to === "all" ? "Semua" : tipeLabel(row.applies_to)}
        </span>
      ),
    },
    {
      key: "period",
      header: "Periode",
      render: (row) => (
        <span className="text-xs text-slate-500">
          {row.start_date ? formatTanggal(row.start_date) : "Sekarang"} -{" "}
          {row.end_date ? formatTanggal(row.end_date) : "Tanpa batas"}
        </span>
      ),
    },
    {
      key: "quota",
      header: "Kuota",
      render: (row) => (
        <span className="text-slate-600">
          {row.quota === null ? "∞" : `${row.used_count}/${row.quota}`}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <DiscountStatusBadge status={discountStatus(row)} />,
    },
    {
      key: "actions",
      header: "Aksi",
      className: "text-right",
      headerClassName: "text-right",
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(row);
              setModalOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" /> Ubah
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => run(() => toggleDiscount(row.id, !row.is_active))}
          >
            {row.is_active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setToDelete(row)}>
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
          <h1 className="text-xl font-bold text-slate-900">Diskon &amp; Promo</h1>
          <p className="mt-1 text-sm text-slate-500">
            Atur kode promo dan potongan harga untuk bus, hotel, atau paket tour.
          </p>
        </div>

        <DataTable
          rows={discounts}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari diskon..."
          getSearchText={(row) => `${row.name} ${row.code ?? ""}`}
          emptyTitle="Belum ada diskon"
          toolbar={
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Tambah Diskon
            </Button>
          }
        />
      </div>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Diskon" : "Tambah Diskon"}
        size="lg"
      >
        <DiscountForm
          discount={editing}
          onCancel={() => setModalOpen(false)}
          onSuccess={() => {
            setModalOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setBusy(true);
          const ok = await run(() => deleteDiscount(toDelete.id));
          setBusy(false);
          if (ok) setToDelete(null);
        }}
        loading={busy}
        title="Hapus Diskon"
        description={`Hapus diskon "${toDelete?.name ?? ""}"? Pemesanan lama tetap tersimpan.`}
      />
    </>
  );
}
