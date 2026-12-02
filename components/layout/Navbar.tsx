import { Suspense } from "react";
import Link from "next/link";
import { Compass, Headphones, Mail } from "lucide-react";
import { Container } from "./Container";
import { NavLinks } from "./NavLinks";
import { MobileNav } from "./MobileNav";
import { NavbarAuth } from "./NavbarAuth";
import { Skeleton } from "@/components/ui";
import { CONTACT_EMAIL, NAV_LINKS, SITE_NAME } from "@/lib/constants";

export function NavbarFallback() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
            <Compass className="h-6 w-6" />
          </span>
          <span className="text-lg font-bold text-primary">{SITE_NAME}</span>
        </Link>
        <Skeleton className="h-9 w-24 rounded-lg" />
      </Container>
    </header>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="hidden border-b border-slate-100 bg-primary-dark text-white lg:block">
        <Container className="flex h-9 items-center justify-between text-xs">
          <p>Selamat datang di {SITE_NAME} - Jelajahi Indonesia bersama kami</p>
          <div className="flex items-center gap-5">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex items-center gap-1.5 transition hover:text-primary-light"
            >
              <Mail className="h-3.5 w-3.5" /> {CONTACT_EMAIL}
            </a>
            <Link
              href="/cs"
              className="flex items-center gap-1.5 transition hover:text-primary-light"
            >
              <Headphones className="h-3.5 w-3.5" /> Pusat Bantuan
            </Link>
          </div>
        </Container>
      </div>

      <Container className="flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
            <Compass className="h-6 w-6" />
          </span>
          <span className="text-lg font-bold text-primary">{SITE_NAME}</span>
        </Link>

        <NavLinks links={NAV_LINKS} />

        <div className="flex items-center gap-2">
          <Suspense
            fallback={
              <div className="hidden items-center gap-2 lg:flex">
                <Skeleton className="h-9 w-20 rounded-xl" />
                <Skeleton className="h-9 w-20 rounded-xl" />
              </div>
            }
          >
            <NavbarAuth />
          </Suspense>
          <MobileNav links={NAV_LINKS} />
        </div>
      </Container>
    </header>
  );
}
