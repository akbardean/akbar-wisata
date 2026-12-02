"use client";

import Link from "next/link";
import * as React from "react";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  User as UserIcon,
  ClipboardList,
} from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { getInitials, roleIsAdmin } from "@/lib/utils";

export function UserMenu({
  name,
  email,
  avatarUrl,
  role,
}: {
  name: string;
  email: string;
  avatarUrl: string | null;
  role?: string | null;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const isAdmin = roleIsAdmin(role);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="relative hidden lg:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-2 transition hover:bg-slate-50"
      >
        <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-white">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={name}
              className="h-full w-full object-cover"
            />
          ) : (
            getInitials(name)
          )}
        </span>
        <ChevronDown className="h-4 w-4 text-slate-500" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-slate-100 bg-white py-2 shadow-lg">
          <div className="px-4 py-2">
            <p className="truncate text-sm font-semibold text-slate-800">
              {name}
            </p>
            <p className="truncate text-xs text-slate-500">{email}</p>
          </div>
          <div className="my-1 h-px bg-slate-100" />
          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <UserIcon className="h-4 w-4" /> Profil Saya
          </Link>
          <Link
            href="/riwayat"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <ClipboardList className="h-4 w-4" /> Riwayat Pesanan
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary-50"
            >
              <LayoutDashboard className="h-4 w-4" /> Dashboard Admin
            </Link>
          )}
          <div className="my-1 h-px bg-slate-100" />
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" /> Keluar
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
