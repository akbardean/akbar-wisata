"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FormModal } from "@/components/admin/FormModal";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { TourForm } from "@/components/admin/forms/TourForm";
import { deleteTour, toggleTour } from "@/lib/actions/admin/catalog";
import { formatRupiah } from "@/lib/utils";
import type { TourPackage } from "@/types";

export function TourManager({
  tours,
  destinations,
}: {
  tours: TourPackage[];
  destinations: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TourPackage | null>(null);
  const [toDelete, setToDelete] = React.useState<TourPackage | null>(null);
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

  const columns: DataTableColumn<TourPackage>[] = [
    {
      key: "title",
      header: "Paket Tour",
      sortable: true,
      sortValue: (row) => row.title,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">{row.title}</p>
          <p className="text-xs text-slate-400">{row.destination}</p>
        </div>
      ),
    },
    {
      key: "duration",
      header: "Durasi",
      render: (row) => <span className="text-slate-600">{row.duration}</span>,
    },
    {
      key: "price",
      header: "Harga / orang",
      sortable: true,
      sortValue: (row) => row.price,
      render: (row) => (
        <span className="font-semibold text-primary">
          {formatRupiah(row.price)}
        </span>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (row) => <ActiveBadge active={row.is_active} />,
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
            onClick={() => run(() => toggleTour(row.id, !row.is_active))}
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
          <h1 className="text-xl font-bold text-slate-900">Paket Tour</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola paket wisata, itinerary, dan fasilitasnya.
          </p>
        </div>

        <DataTable
          rows={tours}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari paket tour..."
          getSearchText={(row) => `${row.title} ${row.destination} ${row.slug}`}
          emptyTitle="Belum ada paket tour"
          toolbar={
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Tambah Paket
            </Button>
          }
        />
      </div>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Paket Tour" : "Tambah Paket Tour"}
        size="xl"
      >
        <TourForm
          tour={editing}
          destinations={destinations}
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
          const ok = await run(() => deleteTour(toDelete.id));
          setBusy(false);
          if (ok) setToDelete(null);
        }}
        loading={busy}
        title="Hapus Paket Tour"
        description={`Hapus paket "${toDelete?.title ?? ""}"? Paket yang sudah dipesan tidak dapat dihapus.`}
      />
    </>
  );
}
