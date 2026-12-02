"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import {
  Menu,
  X,
  Home,
  Bus,
  Hotel,
  Palmtree,
  Headphones,
  LayoutDashboard,
  LogOut,
  User as UserIcon,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { signOut } from "@/lib/actions/auth";
import { cn, roleIsAdmin } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": Home,
  "/bus": Bus,
  "/hotel": Hotel,
  "/tour": Palmtree,
  "/cs": Headphones,
};

export function MobileNav({
  links,
}: {
  links: readonly { href: string; label: string }[];
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdmin = roleIsAdmin(user?.profile?.role);

  const [prevPath, setPrevPath] = React.useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka menu"
        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 lg:hidden"
      >
        <Menu className="h-6 w-6" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-0 flex h-full w-72 max-w-[80%] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <span className="font-bold text-primary">Menu</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {links.map((link) => {
                const Icon = ICONS[link.href] ?? Home;
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            <div className="space-y-2 border-t border-slate-100 p-4">
              {user ? (
                <>
                  <Link
                    href="/profile"
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <UserIcon className="h-4 w-4" /> Profil Saya
                  </Link>
                  <Link
                    href="/riwayat"
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <ClipboardList className="h-4 w-4" /> Riwayat Pesanan
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary-50"
                    >
                      <LayoutDashboard className="h-4 w-4" /> Dashboard Admin
                    </Link>
                  )}
                  <form action={signOut}>
                    <Button
                      type="submit"
                      variant="outline"
                      className="w-full justify-center"
                    >
                      <LogOut className="h-4 w-4" /> Keluar
                    </Button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="block">
                    <Button variant="outline" className="w-full justify-center">
                      Masuk
                    </Button>
                  </Link>
                  <Link href="/register" className="block">
                    <Button className="w-full justify-center">Daftar</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
