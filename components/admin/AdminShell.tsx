"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import {
  BadgePercent,
  Bus,
  ChartColumnIncreasing,
  ClipboardList,
  ExternalLink,
  Hotel,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Palmtree,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/admin/pesanan", label: "Pesanan", icon: ClipboardList },
  { href: "/admin/pesan-cs", label: "Pesan CS", icon: Mail },
  { href: "/admin/pendapatan", label: "Pendapatan", icon: ChartColumnIncreasing },
  { href: "/admin/hotel", label: "Hotel & Kamar", icon: Hotel },
  { href: "/admin/tour", label: "Paket Tour", icon: Palmtree },
  { href: "/admin/bus", label: "Bus & PO", icon: Bus },
  { href: "/admin/terminal", label: "Terminal", icon: MapPin },
  { href: "/admin/diskon", label: "Diskon", icon: BadgePercent },
  { href: "/admin/ulasan", label: "Ulasan", icon: Star },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users },
  { href: "/admin/keamanan", label: "Keamanan", icon: ShieldCheck },
] as const;

function SidebarNav({
  onNavigate,
  csBadgeSlot,
}: {
  onNavigate?: () => void;
  csBadgeSlot?: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto p-4">
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-white/10 text-white"
                : "text-white/70 hover:bg-white/5 hover:text-white",
            )}
          >
            <item.icon className="h-4.5 w-4.5 shrink-0" />
            {item.label}
            {item.href === "/admin/pesan-cs" && csBadgeSlot}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBrand() {
  return (
    <div className="border-b border-white/10 px-5 py-5">
      <Link href="/" className="block">
        <p className="text-lg font-bold text-white">Akbar Wisata</p>
        <p className="text-xs text-white/60">Dashboard Admin</p>
      </Link>
    </div>
  );
}

export function AdminShell({
  userSlot,
  csBadgeSlot,
  children,
}: {
  /** Bagian dinamis (sesi admin) dibungkus Suspense oleh layout. */
  userSlot?: React.ReactNode;
  /** Badge jumlah pesan CS baru, juga dinamis. */
  csBadgeSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-primary-dark lg:flex">
        <SidebarBrand />
        <SidebarNav csBadgeSlot={csBadgeSlot} />
        <div className="border-t border-white/10 p-4">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 transition hover:bg-white/5 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" /> Lihat Situs
          </Link>
        </div>
      </aside>

      {/* Sidebar mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-64 max-w-[85%] flex-col bg-primary-dark shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <span className="font-bold text-white">Menu Admin</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarNav
              onNavigate={() => setOpen(false)}
              csBadgeSlot={csBadgeSlot}
            />
            <div className="border-t border-white/10 p-4">
              <Link
                href="/"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" /> Lihat Situs
              </Link>
            </div>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-6 w-6" />
            </button>
            <p className="flex-1 truncate text-sm font-semibold text-slate-800 sm:text-base">
              Dashboard Admin
            </p>
            <div className="flex items-center gap-3">
              {userSlot ?? (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                  AD
                </span>
              )}
              <form action={signOut}>
                <button
                  type="submit"
                  aria-label="Keluar"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
