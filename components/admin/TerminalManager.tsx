"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Select, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FormModal } from "@/components/admin/FormModal";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { TerminalForm } from "@/components/admin/forms/TerminalForm";
import {
  deleteTerminal,
  toggleTerminal,
} from "@/lib/actions/admin/terminals";
import type { BusTerminal } from "@/types";

export function TerminalManager({ terminals }: { terminals: BusTerminal[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BusTerminal | null>(null);
  const [toDelete, setToDelete] = React.useState<BusTerminal | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [cityFilter, setCityFilter] = React.useState("all");

  const cityOptions = React.useMemo(() => {
    const cities = Array.from(new Set(terminals.map((t) => t.city))).sort(
      (a, b) => a.localeCompare(b, "id"),
    );
    return [
      { label: "Semua kota", value: "all" },
      ...cities.map((city) => ({ label: city, value: city })),
    ];
  }, [terminals]);

  const rows = React.useMemo(
    () =>
      cityFilter === "all"
        ? terminals
        : terminals.filter((terminal) => terminal.city === cityFilter),
    [terminals, cityFilter],
  );

  async function run(
    action: () => Promise<{ error?: string; success?: string }>,
  ): Promise<boolean> {
    try {
      const result = await action();
      if (result.error) {
        toast({ title: "Gagal", description: result.error, variant: "error" });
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
      return false;
    }
  }

  const columns: DataTableColumn<BusTerminal>[] = [
    {
      key: "city",
      header: "Kota",
      sortable: true,
      sortValue: (row) => row.city,
      render: (row) => (
        <span className="whitespace-nowrap font-medium text-slate-700">
          {row.city}
        </span>
      ),
    },
    {
      key: "name",
      header: "Terminal",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="max-w-[260px]">
          <p className="font-semibold text-slate-800">{row.name}</p>
          <p className="line-clamp-2 text-xs text-slate-400">
            {row.address ?? "Alamat belum diisi"}
          </p>
        </div>
      ),
    },
    {
      key: "primary",
      header: "Utama",
      render: (row) =>
        row.is_primary ? (
          <Badge variant="success">Utama</Badge>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: "status",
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
            onClick={() => void run(() => toggleTerminal(row.id, !row.is_active))}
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
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Terminal</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola titik naik/turun bus per kota. Terminal yang sudah dipakai
            tidak dapat dihapus, cukup dinonaktifkan.
          </p>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari kota, terminal, alamat..."
          getSearchText={(row) =>
            `${row.city} ${row.name} ${row.address ?? ""} ${row.notes ?? ""}`
          }
          emptyTitle={
            cityFilter === "all"
              ? "Belum ada terminal"
              : "Tidak ada terminal di kota ini"
          }
          emptyDescription="Tambahkan terminal utama untuk setiap kota yang dilayani."
          toolbar={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Select
                containerClassName="w-full sm:w-[180px]"
                aria-label="Filter kota"
                options={cityOptions}
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
              />
              <Button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Tambah Terminal
              </Button>
            </div>
          }
        />
      </div>

      <FormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Terminal" : "Tambah Terminal"}
      >
        <TerminalForm
          terminal={editing}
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
          const ok = await run(() => deleteTerminal(toDelete.id));
          setBusy(false);
          if (ok) setToDelete(null);
        }}
        loading={busy}
        title="Hapus Terminal"
        description={`Hapus terminal "${toDelete?.name ?? ""}"? Terminal yang sudah dipakai jadwal atau pesanan tidak dapat dihapus.`}
      />
    </>
  );
}
