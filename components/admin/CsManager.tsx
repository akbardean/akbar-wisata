"use client";

import * as React from "react";
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";
import { Button, Modal, Select, Textarea, useToast } from "@/components/ui";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { CsStatusBadge } from "@/components/admin/StatusBadge";
import {
  deleteCsMessage,
  markCsMessageRead,
  updateCsMessage,
} from "@/lib/actions/admin/cs-messages";
import { formatTanggal } from "@/lib/utils";
import type { CsMessage } from "@/types";
const STATUS_OPTIONS = [
  { value: "", label: "Semua status" },
  { value: "baru", label: "Baru" },
  { value: "dibaca", label: "Dibaca" },
  { value: "dibalas", label: "Dibalas" },
  { value: "selesai", label: "Selesai" },
];

const STATUS_ACTIONS = [
  { value: "dibaca", label: "Tandai Dibaca", icon: CheckCircle2 },
  { value: "dibalas", label: "Tandai Dibalas", icon: Send },
  { value: "selesai", label: "Tandai Selesai", icon: RotateCcw },
] as const;

function fullDateTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}

export function CsManager({ messages }: { messages: CsMessage[] }) {
  const { toast } = useToast();
  const [items, setItems] = React.useState<CsMessage[]>(messages);
  const [prevMessages, setPrevMessages] = React.useState(messages);
  if (messages !== prevMessages) {
    setPrevMessages(messages);
    setItems(messages);
  }

  const [statusFilter, setStatusFilter] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [replyDraft, setReplyDraft] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const selected = items.find((m) => m.id === selectedId) ?? null;

  const filtered = React.useMemo(
    () => (statusFilter ? items.filter((m) => m.status === statusFilter) : items),
    [items, statusFilter],
  );

  function patchLocal(id: string, patch: Partial<CsMessage>) {
    setItems((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function openMessage(row: CsMessage) {
    setSelectedId(row.id);
    setReplyDraft(row.admin_reply ?? "");
    // Otomatis tandai 'dibaca' saat dibuka pertama kali.
    if (row.status === "baru") {
      void markCsMessageRead(row.id).then((res) => {
        if (res.error) {
          toast({ title: "Gagal", description: res.error, variant: "error" });
        } else {
          patchLocal(row.id, { status: "dibaca" });
        }
      });
    }
  }

  function closeDetail() {
    setSelectedId(null);
    setReplyDraft("");
    setConfirmDelete(false);
  }

  async function changeStatus(status: string) {
    if (!selected) return;
    setBusy(true);
    const res = await updateCsMessage(selected.id, { status });
    setBusy(false);
    if (res.error) {
      toast({ title: "Gagal", description: res.error, variant: "error" });
      return;
    }
    patchLocal(selected.id, { status });
    toast({ title: res.success ?? "Status diperbarui.", variant: "success" });
  }

  async function saveReply() {
    if (!selected) return;
    setBusy(true);
    const res = await updateCsMessage(selected.id, {
      admin_reply: replyDraft,
    });
    setBusy(false);
    if (res.error) {
      toast({ title: "Gagal", description: res.error, variant: "error" });
      return;
    }
    patchLocal(selected.id, {
      admin_reply: replyDraft.trim() || null,
      status:
        replyDraft.trim() &&
        (selected.status === "baru" || selected.status === "dibaca")
          ? "dibalas"
          : selected.status,
      ...(replyDraft.trim() ? { replied_at: new Date().toISOString() } : {}),
    });
    toast({ title: res.success ?? "Balasan disimpan.", variant: "success" });
  }

  async function confirmDeleteMessage() {
    if (!selected) return;
    setBusy(true);
    const res = await deleteCsMessage(selected.id);
    setBusy(false);
    if (res.error) {
      toast({ title: "Gagal", description: res.error, variant: "error" });
      return;
    }
    const id = selected.id;
    setItems((prev) => prev.filter((m) => m.id !== id));
    toast({ title: res.success ?? "Pesan dihapus.", variant: "success" });
    closeDetail();
  }

  const columns: DataTableColumn<CsMessage>[] = [
    {
      key: "name",
      header: "Pengguna",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{row.name}</p>
          <p className="truncate text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: "subject",
      header: "Subjek",
      render: (row) => (
        <span className="block max-w-[180px] truncate text-slate-700">
          {row.subject || "—"}
        </span>
      ),
    },
    {
      key: "message",
      header: "Pesan",
      render: (row) => (
        <span className="line-clamp-2 block max-w-[280px] text-slate-600">
          {row.message}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Tanggal",
      sortable: true,
      sortValue: (row) => new Date(row.created_at).getTime(),
      render: (row) => (
        <span className="whitespace-nowrap text-slate-600">
          {formatTanggal(row.created_at)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <CsStatusBadge status={row.status} />,
    },
  ];

  return (
    <>
      <DataTable
        rows={filtered}
        columns={columns}
        rowKey={(row) => row.id}
        searchPlaceholder="Cari nama, email, subjek, atau isi pesan..."
        getSearchText={(row) =>
          `${row.name} ${row.email} ${row.subject ?? ""} ${row.message}`
        }
        pageSize={10}
        emptyTitle="Belum ada pesan CS"
        emptyDescription="Pesan dari halaman Pusat Bantuan akan tampil di sini."
        onRowClick={openMessage}
        toolbar={
          <div className="w-full sm:w-52">
            <Select
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
              }}
              aria-label="Filter status"
            />
          </div>
        }
      />

      <Modal
        open={Boolean(selected)}
        onClose={closeDetail}
        title={selected?.subject || "Detail Pesan CS"}
        description={
          selected
            ? `${selected.name} · ${fullDateTime(selected.created_at)}`
            : undefined
        }
        className="max-w-2xl"
        footer={
          selected ? (
            <>
              <Button
                variant="danger"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
              >
                <Trash2 className="h-4 w-4" /> Hapus
              </Button>
              <Button variant="outline" onClick={closeDetail} disabled={busy}>
                Tutup
              </Button>
              <Button onClick={() => void saveReply()} loading={busy}>
                <Send className="h-4 w-4" /> Simpan
              </Button>
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Pengirim
                </p>
                <p className="mt-1 font-semibold text-slate-800">
                  {selected.name}
                </p>
                <p className="break-all text-slate-600">{selected.email}</p>
                {selected.phone && (
                  <p className="text-slate-600">HP: {selected.phone}</p>
                )}
                <p className="text-xs text-slate-400">
                  {selected.user_id ? `Akun: ${selected.user_id}` : "Tamu (tanpa akun)"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Status
                </p>
                <div className="mt-1">
                  <CsStatusBadge status={selected.status} />
                </div>
                {selected.replied_at && (
                  <p className="mt-1 text-xs text-slate-400">
                    Dibalas {fullDateTime(selected.replied_at)}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <a
                    href={`mailto:${selected.email}?subject=${encodeURIComponent(
                      `Re: ${selected.subject || "Pesan Anda di Akbar Wisata"}`,
                    )}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-primary/40 hover:text-primary"
                  >
                    <Mail className="h-3.5 w-3.5" /> Balas via Email
                  </a>
                  {selected.phone && (
                    <a
                      href={waLink(selected.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Balas via
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Isi Pesan
              </p>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-100 bg-white p-4 text-sm leading-relaxed text-slate-700">
                {selected.message}
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Ubah Status
              </p>
              <div className="flex flex-wrap gap-2">
                {STATUS_ACTIONS.map((action) => (
                  <Button
                    key={action.value}
                    type="button"
                    variant={selected.status === action.value ? "primary" : "outline"}
                    size="sm"
                    disabled={busy || selected.status === action.value}
                    onClick={() => void changeStatus(action.value)}
                  >
                    <action.icon className="h-4 w-4" /> {action.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Catatan / Balasan Admin
              </p>
              <Textarea
                name="admin_reply"
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder="Tuliskan balasan atau catatan internal untuk pesan ini..."
                maxLength={2000}
                rows={4}
              />
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void confirmDeleteMessage()}
        title="Hapus pesan CS?"
        description={
          selected
            ? `Pesan dari "${selected.name}" akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`
            : undefined
        }
        confirmLabel="Ya, hapus"
        loading={busy}
      />
    </>
  );
}
