"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { ShieldCheck, User as UserIcon } from "lucide-react";
import { Badge, Select, useToast } from "@/components/ui";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { changeUserRole } from "@/lib/actions/admin/users";
import { cn, formatTanggal, getInitials } from "@/lib/utils";
import type { UserRole } from "@/types";

export interface AdminUser {
  id: string;
  full_name: string | null;
  phone: string | null;
  phone_verified_at: string | null;
  avatar_url: string | null;
  role: UserRole | null;
  created_at: string;
  email: string | null;
}

const ROLE_OPTIONS = [
  { label: "User", value: "user" },
  { label: "Admin", value: "admin" },
];

function RoleBadge({ role }: { role: UserRole | null }) {
  if (role === "admin") return <Badge variant="info">Admin</Badge>;
  return <Badge variant="outline">User</Badge>;
}

export function UserManager({
  users,
  currentUserId,
}: {
  users: AdminUser[];
  currentUserId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [phoneFilter, setPhoneFilter] = React.useState("all");

  async function onRoleChange(id: string, role: string) {
    const result = await changeUserRole(id, role as UserRole);
    if (result.error) {
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Berhasil", variant: "success" });
    router.refresh();
  }

  const rows = React.useMemo(
    () =>
      users.filter((u) => {
        if (roleFilter !== "all" && (u.role ?? "user") !== roleFilter) {
          return false;
        }
        if (phoneFilter === "verified" && !u.phone_verified_at) return false;
        if (phoneFilter === "unverified" && u.phone_verified_at) return false;
        return true;
      }),
    [users, roleFilter, phoneFilter],
  );

  const columns: DataTableColumn<AdminUser>[] = [
    {
      key: "name",
      header: "Pengguna",
      sortable: true,
      sortValue: (row) => row.full_name ?? "",
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {row.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={row.avatar_url}
                alt={row.full_name ?? ""}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(row.full_name ?? "?")
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-800">
              {row.full_name ?? "Tanpa nama"}
              {row.id === currentUserId && (
                <span className="ml-1 text-xs font-normal text-slate-400">
                  (Anda)
                </span>
              )}
            </p>
            <p className="truncate text-xs text-slate-400">
              {row.email ?? row.phone ?? "-"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => <RoleBadge role={row.role} />,
    },
    {
      key: "phoneVerified",
      header: "Verifikasi Telepon",
      sortable: true,
      sortValue: (row) => (row.phone_verified_at ? "1" : "0"),
      render: (row) =>
        row.phone_verified_at ? (
          <div className="space-y-0.5 whitespace-nowrap">
            <Badge variant="success">Terverifikasi</Badge>
            <p className="text-[11px] text-slate-400">
              {formatTanggal(row.phone_verified_at)}
            </p>
          </div>
        ) : (
          <Badge variant="warning">Belum verifikasi</Badge>
        ),
    },
    {
      key: "created",
      header: "Terdaftar",
      sortable: true,
      sortValue: (row) => row.created_at,
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatTanggal(row.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Ubah Role",
      className: "text-right",
      headerClassName: "text-right",
      render: (row) => (
        <div className="flex items-center justify-end">
          <Select
            className={cn("h-9 w-36 text-xs")}
            aria-label="Ubah role"
            options={ROLE_OPTIONS}
            value={row.role ?? "user"}
            onChange={(e) => onRoleChange(row.id, e.target.value)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengguna</h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola akun dan hak akses pengguna.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <UserIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-slate-900">{users.length}</p>
            <p className="text-xs text-slate-500">Total pengguna</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-slate-900">
              {users.filter((u) => u.role === "admin").length}
            </p>
            <p className="text-xs text-slate-500">Admin</p>
          </div>
        </div>
      </div>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        searchPlaceholder="Cari nama atau email..."
        getSearchText={(row) =>
          `${row.full_name ?? ""} ${row.email ?? ""} ${row.phone ?? ""}`
        }
        emptyTitle="Belum ada pengguna"
        toolbar={
          <div className="flex flex-wrap gap-2">
            <Select
              className="h-10 w-40"
              aria-label="Filter role"
              options={[{ label: "Semua role", value: "all" }, ...ROLE_OPTIONS]}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            />
            <Select
              className="h-10 w-48"
              aria-label="Filter verifikasi telepon"
              options={[
                { label: "Semua verifikasi", value: "all" },
                { label: "Terverifikasi", value: "verified" },
                { label: "Belum verifikasi", value: "unverified" },
              ]}
              value={phoneFilter}
              onChange={(e) => setPhoneFilter(e.target.value)}
            />
          </div>
        }
      />
    </div>
  );
}
