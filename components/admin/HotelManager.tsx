"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { BedDouble, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { FormModal } from "@/components/admin/FormModal";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { HotelForm } from "@/components/admin/forms/HotelForm";
import { RoomForm } from "@/components/admin/forms/RoomForm";
import {
  deleteHotel,
  deleteRoom,
  toggleHotel,
  toggleRoom,
} from "@/lib/actions/admin/catalog";
import { formatRupiah } from "@/lib/utils";
import type { Hotel, Room } from "@/types";

export function HotelManager({
  hotels,
  rooms,
}: {
  hotels: Hotel[];
  rooms: Room[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [hotelModalOpen, setHotelModalOpen] = React.useState(false);
  const [editingHotel, setEditingHotel] = React.useState<Hotel | null>(null);
  const [hotelToDelete, setHotelToDelete] = React.useState<Hotel | null>(null);

  const [roomHotel, setRoomHotel] = React.useState<Hotel | null>(null);
  const [roomModalOpen, setRoomModalOpen] = React.useState(false);
  const [editingRoom, setEditingRoom] = React.useState<Room | null>(null);
  const [roomToDelete, setRoomToDelete] = React.useState<Room | null>(null);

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

  const hotelColumns: DataTableColumn<Hotel>[] = [
    {
      key: "name",
      header: "Hotel",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">{row.name}</p>
          <p className="text-xs text-slate-400">{row.city}</p>
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      sortable: true,
      sortValue: (row) => row.rating,
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-slate-600">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          {row.rating}
        </span>
      ),
    },
    {
      key: "rooms",
      header: "Kamar",
      render: (row) => (
        <span className="text-slate-500">
          {rooms.filter((r) => r.hotel_id === row.id).length} kamar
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
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setRoomHotel(row)}>
            <BedDouble className="h-4 w-4" /> Kamar
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditingHotel(row);
              setHotelModalOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" /> Ubah
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => run(() => toggleHotel(row.id, !row.is_active))}
          >
            {row.is_active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setHotelToDelete(row)}>
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  const roomColumns: DataTableColumn<Room>[] = [
    {
      key: "name",
      header: "Kamar",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => <span className="font-semibold text-slate-800">{row.name}</span>,
    },
    {
      key: "price",
      header: "Harga / malam",
      sortable: true,
      sortValue: (row) => row.price_per_night,
      render: (row) => (
        <span className="font-semibold text-primary">
          {formatRupiah(row.price_per_night)}
        </span>
      ),
    },
    {
      key: "capacity",
      header: "Kapasitas",
      render: (row) => <span className="text-slate-600">{row.capacity} orang</span>,
    },
    {
      key: "stock",
      header: "Stok",
      render: (row) => <span className="text-slate-600">{row.stock}</span>,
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
              setEditingRoom(row);
              setRoomModalOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" /> Ubah
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => run(() => toggleRoom(row.id, !row.is_active))}
          >
            {row.is_active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setRoomToDelete(row)}>
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  const hotelRooms = roomHotel
    ? rooms.filter((r) => r.hotel_id === roomHotel.id)
    : [];

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Hotel &amp; Kamar</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola data hotel dan kamar yang tersedia.
          </p>
        </div>

        <DataTable
          rows={hotels}
          columns={hotelColumns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari hotel..."
          getSearchText={(row) => `${row.name} ${row.city} ${row.address}`}
          emptyTitle="Belum ada hotel"
          toolbar={
            <Button
              onClick={() => {
                setEditingHotel(null);
                setHotelModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Tambah Hotel
            </Button>
          }
        />
      </div>

      <FormModal
        open={hotelModalOpen}
        onClose={() => setHotelModalOpen(false)}
        title={editingHotel ? "Ubah Hotel" : "Tambah Hotel"}
        size="lg"
      >
        <HotelForm
          hotel={editingHotel}
          onCancel={() => setHotelModalOpen(false)}
          onSuccess={() => {
            setHotelModalOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <FormModal
        open={Boolean(roomHotel)}
        onClose={() => setRoomHotel(null)}
        title={`Kamar - ${roomHotel?.name ?? ""}`}
        size="xl"
      >
        <DataTable
          rows={hotelRooms}
          columns={roomColumns}
          rowKey={(row) => row.id}
          searchPlaceholder="Cari kamar..."
          getSearchText={(row) => row.name}
          pageSize={5}
          emptyTitle="Belum ada kamar"
          toolbar={
            <Button
              onClick={() => {
                setEditingRoom(null);
                setRoomModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Tambah Kamar
            </Button>
          }
        />
      </FormModal>

      <FormModal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? "Ubah Kamar" : "Tambah Kamar"}
      >
        {roomHotel && (
          <RoomForm
            hotelId={roomHotel.id}
            room={editingRoom}
            onCancel={() => setRoomModalOpen(false)}
            onSuccess={() => {
              setRoomModalOpen(false);
              router.refresh();
            }}
          />
        )}
      </FormModal>

      <ConfirmDialog
        open={Boolean(hotelToDelete)}
        onClose={() => setHotelToDelete(null)}
        onConfirm={async () => {
          if (!hotelToDelete) return;
          setBusy(true);
          const ok = await run(() => deleteHotel(hotelToDelete.id));
          setBusy(false);
          if (ok) setHotelToDelete(null);
        }}
        loading={busy}
        title="Hapus Hotel"
        description={`Hapus hotel "${hotelToDelete?.name ?? ""}" beserta kamarnya? Hotel yang sudah dipesan tidak dapat dihapus.`}
      />

      <ConfirmDialog
        open={Boolean(roomToDelete)}
        onClose={() => setRoomToDelete(null)}
        onConfirm={async () => {
          if (!roomToDelete) return;
          setBusy(true);
          const ok = await run(() => deleteRoom(roomToDelete.id));
          setBusy(false);
          if (ok) setRoomToDelete(null);
        }}
        loading={busy}
        title="Hapus Kamar"
        description={`Hapus kamar "${roomToDelete?.name ?? ""}"?`}
      />
    </>
  );
}
