"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FormModal } from "@/components/admin/FormModal";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { BusCompanyForm } from "@/components/admin/forms/BusCompanyForm";
import { BusForm } from "@/components/admin/forms/BusForm";
import {
  deleteBus,
  deleteBusCompany,
  toggleBus,
  toggleBusCompany,
} from "@/lib/actions/admin/catalog";
import { formatRupiah, formatWaktu } from "@/lib/utils";
import type { Bus, BusCompany, BusTerminal } from "@/types";

export function BusManager({
  buses,
  companies,
  terminals,
}: {
  buses: Bus[];
  companies: BusCompany[];
  terminals: BusTerminal[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [companyModalOpen, setCompanyModalOpen] = React.useState(false);
  const [editingCompany, setEditingCompany] = React.useState<BusCompany | null>(
    null,
  );
  const [companyToDelete, setCompanyToDelete] =
    React.useState<BusCompany | null>(null);

  const [busModalOpen, setBusModalOpen] = React.useState(false);
  const [editingBus, setEditingBus] = React.useState<Bus | null>(null);
  const [busToDelete, setBusToDelete] = React.useState<Bus | null>(null);

  const [busy, setBusy] = React.useState(false);

  const companyName = React.useMemo(() => {
    const map = new Map(companies.map((c) => [c.id, c.name]));
    return (id: string | null) => (id ? (map.get(id) ?? "-") : "-");
  }, [companies]);

  const terminalName = React.useMemo(() => {
    const map = new Map(terminals.map((t) => [t.id, t.name]));
    return (id: string | null) => (id ? (map.get(id) ?? "-") : "—");
  }, [terminals]);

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

  async function confirmDeleteCompany() {
    if (!companyToDelete) return;
    setBusy(true);
    const ok = await run(() => deleteBusCompany(companyToDelete.id));
    setBusy(false);
    if (ok) setCompanyToDelete(null);
  }

  async function confirmDeleteBus() {
    if (!busToDelete) return;
    setBusy(true);
    const ok = await run(() => deleteBus(busToDelete.id));
    setBusy(false);
    if (ok) setBusToDelete(null);
  }

  const companyColumns: DataTableColumn<BusCompany>[] = [
    {
      key: "name",
      header: "Perusahaan (PO)",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => <span className="font-semibold text-slate-800">{row.name}</span>,
    },
    {
      key: "buses",
      header: "Jumlah Bus",
      render: (row) => (
        <span className="text-slate-500">
          {buses.filter((b) => b.company_id === row.id).length}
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
              setEditingCompany(row);
              setCompanyModalOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" /> Ubah
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => run(() => toggleBusCompany(row.id, !row.is_active))}
          >
            {row.is_active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCompanyToDelete(row)}
          >
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  const busColumns: DataTableColumn<Bus>[] = [
    {
      key: "name",
      header: "Armada",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">{row.name}</p>
          <p className="text-xs text-slate-400">{row.class}</p>
        </div>
      ),
    },
    {
      key: "route",
      header: "Rute",
      render: (row) => (
        <span className="text-slate-600">
          {row.origin} &rarr; {row.destination}
        </span>
      ),
    },
    {
      key: "time",
      header: "Jam",
      render: (row) => (
        <span className="text-slate-600">
          {formatWaktu(row.departure_time)} - {formatWaktu(row.arrival_time)}
        </span>
      ),
    },
    {
      key: "company",
      header: "PO",
      render: (row) => (
        <span className="text-slate-600">{companyName(row.company_id)}</span>
      ),
    },
    {
      key: "terminals",
      header: "Terminal",
      render: (row) => (
        <div className="text-xs text-slate-600">
          <p>
            <span className="font-medium text-slate-500">Naik:</span>{" "}
            {terminalName(row.boarding_terminal_id)}
          </p>
          <p>
            <span className="font-medium text-slate-500">Turun:</span>{" "}
            {terminalName(row.dropoff_terminal_id)}
          </p>
        </div>
      ),
    },
    {
      key: "price",
      header: "Harga",
      sortable: true,
      sortValue: (row) => row.price,
      render: (row) => (
        <span className="font-semibold text-primary">
          {formatRupiah(row.price)}
        </span>
      ),
    },
    {
      key: "seats",
      header: "Kursi",
      render: (row) => <span className="text-slate-600">{row.total_seats}</span>,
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
              setEditingBus(row);
              setBusModalOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" /> Ubah
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => run(() => toggleBus(row.id, !row.is_active))}
          >
            {row.is_active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setBusToDelete(row)}>
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bus &amp; PO</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola perusahaan bus (PO) dan jadwal keberangkatan.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="font-semibold text-slate-800">Perusahaan Bus (PO)</h2>
          <DataTable
            rows={companies}
            columns={companyColumns}
            rowKey={(row) => row.id}
            searchPlaceholder="Cari PO..."
            getSearchText={(row) => row.name}
            pageSize={5}
            emptyTitle="Belum ada PO"
            toolbar={
              <Button
                onClick={() => {
                  setEditingCompany(null);
                  setCompanyModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Tambah PO
              </Button>
            }
          />
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold text-slate-800">Jadwal Bus</h2>
          <DataTable
            rows={buses}
            columns={busColumns}
            rowKey={(row) => row.id}
            searchPlaceholder="Cari bus, rute..."
            getSearchText={(row) =>
              `${row.name} ${row.class} ${row.origin} ${row.destination} ${terminalName(row.boarding_terminal_id)} ${terminalName(row.dropoff_terminal_id)}`
            }
            emptyTitle="Belum ada jadwal bus"
            toolbar={
              <Button
                onClick={() => {
                  setEditingBus(null);
                  setBusModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Tambah Jadwal
              </Button>
            }
          />
        </section>
      </div>

      <FormModal
        open={companyModalOpen}
        onClose={() => setCompanyModalOpen(false)}
        title={editingCompany ? "Ubah PO" : "Tambah PO"}
      >
        <BusCompanyForm
          company={editingCompany}
          onCancel={() => setCompanyModalOpen(false)}
          onSuccess={() => {
            setCompanyModalOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <FormModal
        open={busModalOpen}
        onClose={() => setBusModalOpen(false)}
        title={editingBus ? "Ubah Jadwal Bus" : "Tambah Jadwal Bus"}
        size="lg"
      >
        <BusForm
          bus={editingBus}
          companies={companies}
          terminals={terminals}
          onCancel={() => setBusModalOpen(false)}
          onSuccess={() => {
            setBusModalOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <ConfirmDialog
        open={Boolean(companyToDelete)}
        onClose={() => setCompanyToDelete(null)}
        onConfirm={confirmDeleteCompany}
        loading={busy}
        title="Hapus PO"
        description={`Hapus PO "${companyToDelete?.name ?? ""}"? PO yang masih dipakai tidak dapat dihapus.`}
      />

      <ConfirmDialog
        open={Boolean(busToDelete)}
        onClose={() => setBusToDelete(null)}
        onConfirm={confirmDeleteBus}
        loading={busy}
        title="Hapus Jadwal Bus"
        description={`Hapus jadwal "${busToDelete?.name ?? ""}"? Bus yang sudah dipesan tidak dapat dihapus.`}
      />
    </div>
  );
}
