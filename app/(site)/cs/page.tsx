import type { Metadata } from "next";
import { Suspense } from "react";
import { Mail, MapPin, MessageCircle, PhoneCall } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { ContactForm } from "@/components/cs/ContactForm";
import { MyMessages } from "@/components/cs/MyMessages";
import { CONTACT_ADDRESS, CONTACT_EMAIL, CONTACT_PHONE, SITE_NAME, WHATSAPP_NUMBER } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Pusat Bantuan | ${SITE_NAME}`,
};

export default function CsPage() {
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Halo Akbar Wisata, saya ingin konsultasi tentang perjalanan.",
  )}`;

  return (
    <Container className="py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">
          Pusat Bantuan &amp; Hubungi Kami
        </h1>
        <p className="text-sm text-slate-500">
          Tim customer service kami siap membantu Anda 24/7 melalui berbagai
          saluran komunikasi.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <ContactForm />

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Informasi Kontak
            </h2>
            <ul className="mt-4 space-y-4 text-sm text-slate-600">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{CONTACT_ADDRESS}</span>
              </li>
              <li className="flex items-center gap-3">
                <PhoneCall className="h-4 w-4 shrink-0 text-primary" />
                <span>{CONTACT_PHONE}</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <span>{CONTACT_EMAIL}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Chat Langsung
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Untuk pertanyaan cepat, silakan hubungi kami melalui WhatsApp.
            </p>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700"
            >
              <MessageCircle className="h-4 w-4" /> Chat WhatsApp
            </a>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-gradient-to-br from-primary-dark to-primary p-6 text-white shadow-sm">
            <h2 className="text-lg font-semibold">Jam Operasional</h2>
            <div className="mt-3 space-y-2 text-sm text-primary-50">
              <div className="flex justify-between">
                <span>Senin - Jumat</span>
                <span>08.00 - 21.00 WIB</span>
              </div>
              <div className="flex justify-between">
                <span>Sabtu - Minggu</span>
                <span>09.00 - 17.00 WIB</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Suspense fallback={<MyMessagesSkeleton />}>
        <MyMessages />
      </Suspense>
    </Container>
  );
}

function MyMessagesSkeleton() {
  return (
    <section className="mt-6 animate-pulse rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="h-5 w-32 rounded bg-slate-200" />
      <div className="mt-2 h-4 w-64 rounded bg-slate-100" />
      <div className="mt-5 h-24 rounded-xl bg-slate-100" />
    </section>
  );
}
