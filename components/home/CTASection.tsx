import Link from "next/link";
import { MessageCircle, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui";
import { Container } from "@/components/layout/Container";
import { SITE_NAME, WHATSAPP_NUMBER } from "@/lib/constants";

export function CTASection() {
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Halo Akbar Wisata, saya ingin bertanya tentang paket perjalanan.",
  )}`;

  return (
    <section className="py-16 sm:py-20">
      <Container>
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-12 text-center sm:px-12 sm:py-16">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary-light/20" />
          <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-primary-dark/40" />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
              Siap Memulai Perjalanan Anda?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-primary-50 sm:text-base">
              Pesan sekarang atau hubungi tim {SITE_NAME} untuk merencanakan
              liburan impian Anda bersama keluarga dan teman.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/tour" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="secondary"
                  className="w-full justify-center sm:w-auto"
                >
                  Jelajahi Paket Tour
                </Button>
              </Link>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full justify-center border-white/40 bg-transparent text-white hover:bg-white/10 sm:w-auto"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat WhatsApp
                </Button>
              </a>
            </div>
            <p className="mt-6 flex items-center justify-center gap-2 text-xs text-primary-100">
              <PhoneCall className="h-3.5 w-3.5" />
              Atau telepon kami di jam kerja 08.00 - 21.00 WIB
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
