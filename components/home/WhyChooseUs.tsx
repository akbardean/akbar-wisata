import { BadgeCheck, Headset, ShieldCheck, Wallet } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { SectionHeading } from "@/components/shared/SectionHeading";

const FITUR = [
  {
    icon: Wallet,
    title: "Harga Terbaik",
    description:
      "Dapatkan harga kompetitif tanpa biaya tersembunyi untuk setiap pemesanan.",
  },
  {
    icon: ShieldCheck,
    title: "Pembayaran Aman",
    description:
      "Transaksi diproses dengan aman dan data pribadi Anda selalu terlindungi.",
  },
  {
    icon: BadgeCheck,
    title: "Mitra Terverifikasi",
    description:
      "Bekerja sama dengan operator bus, hotel, dan tour yang telah terverifikasi.",
  },
  {
    icon: Headset,
    title: "Dukungan 24/7",
    description:
      "Tim customer service siap membantu Anda kapan saja sebelum dan sesudah perjalanan.",
  },
];

export function WhyChooseUs() {
  return (
    <section className="py-16 sm:py-20">
      <Container>
        <SectionHeading
          eyebrow="Kenapa Kami"
          title="Alasan Memilih Akbar Wisata"
          description="Kami berkomitmen memberikan pengalaman perjalanan yang nyaman dan terpercaya."
        />

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FITUR.map((fitur) => {
            const Icon = fitur.icon;
            return (
              <div
                key={fitur.title}
                className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary">
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">
                  {fitur.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {fitur.description}
                </p>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
