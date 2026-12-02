import { Quote } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { StarRating } from "@/components/shared/StarRating";
import { getInitials } from "@/lib/utils";

const TESTIMONI = [
  {
    name: "Rina Wijaya",
    city: "Jakarta",
    rating: 5,
    message:
      "Proses pemesanan cepat dan mudah. Tiket bus langsung terkonfirmasi, perjalanan jadi tenang.",
  },
  {
    name: "Andi Pratama",
    city: "Surabaya",
    rating: 5,
    message:
      "Paket tour Bali sangat memuaskan. Itinerary jelas dan guide-nya ramah. Recommended!",
  },
  {
    name: "Siti Nurhaliza",
    city: "Bandung",
    rating: 4,
    message:
      "Hotel pilihan bagus dan sesuai deskripsi. Customer service responsif saat saya bertanya.",
  },
];

export function Testimonials() {
  return (
    <section className="bg-slate-50 py-16 sm:py-20">
      <Container>
        <SectionHeading
          eyebrow="Testimoni"
          title="Cerita dari Pelanggan Kami"
          description="Ribuan pelanggan telah mempercayakan perjalanannya kepada Akbar Wisata."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {TESTIMONI.map((t) => (
            <div
              key={t.name}
              className="flex flex-col rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"
            >
              <Quote className="h-8 w-8 text-primary-100" />
              <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-600">
                &ldquo;{t.message}&rdquo;
              </p>
              <StarRating value={t.rating} className="mt-4" />
              <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                  {getInitials(t.name)}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {t.name}
                  </p>
                  <p className="text-xs text-slate-500">{t.city}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
