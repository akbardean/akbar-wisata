import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Tab di halaman Paket Tour: daftar paket dan pengelolaan destinasi.
 * Destinasi dipindah ke /admin/tour/destinasi agar tetap dikelola.
 */
export function TourTabs({
  active,
}: {
  active: "tours" | "destinations";
}) {
  const tabs = [
    { href: "/admin/tour", label: "Paket Tour", value: "tours" },
    { href: "/admin/tour/destinasi", label: "Destinasi", value: "destinations" },
  ] as const;

  return (
    <nav
      className="flex flex-wrap gap-2 border-b border-primary-100 pb-1"
      aria-label="Tab Paket Tour"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={active === tab.value ? "page" : undefined}
          className={cn(
            "rounded-t-xl px-4 py-2 text-sm font-semibold transition",
            active === tab.value
              ? "border border-b-0 border-primary-100 bg-primary-50 text-primary"
              : "border border-transparent text-slate-500 hover:bg-primary-50/60 hover:text-primary",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
