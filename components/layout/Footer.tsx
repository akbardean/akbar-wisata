import Link from "next/link";
import { cacheLife } from "next/cache";
import { Compass, Globe, Mail, MapPin, Phone, Share2 } from "lucide-react";
import { Container } from "./Container";
import {
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  NAV_LINKS,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/constants";

const LAYANAN_LINKS = [
  { href: "/bus", label: "Tiket Bus" },
  { href: "/hotel", label: "Kamar Hotel" },
  { href: "/tour", label: "Paket Tour" },
  { href: "/cs", label: "Pusat Bantuan" },
];

const AKUN_LINKS = [
  { href: "/riwayat", label: "Riwayat Pesanan" },
  { href: "/profile", label: "Profil Saya" },
  { href: "/login", label: "Masuk" },
  { href: "/register", label: "Daftar" },
];

export async function Footer() {
  "use cache";
  cacheLife("max");

  return (
    <footer className="mt-auto bg-primary-dark text-slate-300">
      <Container className="grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary-dark">
              <Compass className="h-6 w-6" />
            </span>
            <span className="text-lg font-bold text-white">{SITE_NAME}</span>
          </Link>
          <p className="text-sm leading-relaxed text-slate-400">
            {SITE_TAGLINE}. Pesan tiket bus, hotel, dan paket tour dengan mudah,
            cepat, dan terpercaya.
          </p>
          <div className="flex gap-3 pt-1">
            <a
              href="#"
              aria-label="Instagram"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 transition hover:bg-primary-light hover:text-primary-dark"
            >
              <Share2 className="h-4 w-4" />
            </a>
            <a
              href="#"
              aria-label="Facebook"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 transition hover:bg-primary-light hover:text-primary-dark"
            >
              <Globe className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-white">
            Navigasi
          </h3>
          <ul className="space-y-3 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="transition hover:text-primary-light"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-white">
            Layanan
          </h3>
          <ul className="space-y-3 text-sm">
            {LAYANAN_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="transition hover:text-primary-light"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-white">
            Hubungi Kami
          </h3>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-light" />
              <span>{CONTACT_ADDRESS}</span>
            </li>
            <li className="flex items-center gap-3">
              <Phone className="h-4 w-4 shrink-0 text-primary-light" />
              <span>{CONTACT_PHONE}</span>
            </li>
            <li className="flex items-center gap-3">
              <Mail className="h-4 w-4 shrink-0 text-primary-light" />
              <span>{CONTACT_EMAIL}</span>
            </li>
          </ul>
          <ul className="space-y-2 pt-2 text-sm">
            {AKUN_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="transition hover:text-primary-light"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Container>

      <div className="border-t border-white/10 py-6">
        <Container className="flex flex-col items-center justify-between gap-2 text-xs text-slate-400 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} {SITE_NAME}. Semua hak cipta
            dilindungi.
          </p>
          <p>Dibuat dengan penuh semangat untuk wisata Indonesia.</p>
        </Container>
      </div>
    </footer>
  );
}
