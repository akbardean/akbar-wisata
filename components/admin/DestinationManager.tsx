"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Button,
  useToast,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FormModal } from "@/components/admin/FormModal";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { DestinationForm } from "@/components/admin/forms/DestinationForm";
import {
  deleteDestination,
  toggleDestination,
} from "@/lib/actions/admin/catalog";
import type { Destination } from "@/types";

export function DestinationManager({
  destinations,
}: {
  destinations: Destination[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Destination | null>(null);
  const [toDelete, setToDelete] = React.useState<Destination | null>(null);
  const [busy, setBusy] = React.useState(false);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(row: Destination) {
    setEditing(row);
    setFormOpen(true);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    const result = await deleteDestination(toDelete.id);
    setBusy(false);
    if (result.error) {
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Dihapus", variant: "success" });
    setToDelete(null);
    router.refresh();
  }

  async function handleToggle(row: Destination) {
    const result = await toggleDestination(row.id, !row.is_active);
    if (result.error) {
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Status diubah", variant: "success" });
    router.refresh();
  }

  const columns: DataTableColumn<Destination>[] = [
    {
      key: "name",
      header: "Destinasi",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">{row.name}</p>
          <p className="text-xs text-slate-400">{row.slug}</p>
        </div>
      ),
    },
    {
      key: "tagline",
      header: "Tagline",
      render: (row) => (
        <span className="text-slate-500">{row.tagline ?? "-"}</span>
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
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
            <Pencil className="h-4 w-4" /> Ubah
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleToggle(row)}>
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
      <DataTable
        rows={destinations}
        columns={columns}
        rowKey={(row) => row.id}
        searchPlaceholder="Cari destinasi..."
        getSearchText={(row) => `${row.name} ${row.slug} ${row.tagline ?? ""}`}
        emptyTitle="Belum ada destinasi"
        emptyDescription="Tambahkan destinasi populer untuk ditampilkan di beranda."
        toolbar={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Tambah Destinasi
          </Button>
        }
      />

      <FormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Ubah Destinasi" : "Tambah Destinasi"}
      >
        <DestinationForm
          destination={editing}
          onCancel={() => setFormOpen(false)}
          onSuccess={() => {
            setFormOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={busy}
        title="Hapus Destinasi"
        description={`Hapus destinasi "${toDelete?.name ?? ""}"? Tindakan ini tidak dapat dibatalkan.`}
      />
    </>
  );
}
