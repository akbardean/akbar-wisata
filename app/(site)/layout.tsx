import { Suspense } from "react";
import { Footer } from "@/components/layout/Footer";
import { Navbar, NavbarFallback } from "@/components/layout/Navbar";

/**
 * Layout untuk seluruh halaman publik/terautentikasi (route group `(site)`).
 * Route group tidak memengaruhi URL — semua path tetap seperti semula.
 * Halaman /admin TIDAK melewati layout ini sehingga Navbar & Footer publik
 * tidak dirender di dashboard admin.
 */
export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Suspense fallback={<NavbarFallback />}>
        <Navbar />
      </Suspense>
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
    </>
  );
}
