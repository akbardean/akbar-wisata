import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { formatTanggal } from "@/lib/utils";
import type { LegalPage } from "@/lib/data/legal";

const SAWAT_LAIN: { href: string; label: string }[] = [
  { href: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { href: "/kebijakan-pembatalan", label: "Kebijakan Pembatalan" },
];

/**
 * Tampilan dokumen legal. Seluruh judul, versi, dan isi berasal dari
 * tabel `legal_pages` (lihat lib/data/legal.ts), bukan teks statis di UI.
 */
export function LegalPageView({
  page,
  currentSlug,
}: {
  page: LegalPage | null;
  currentSlug: string;
}) {
  return (
    <Container className="py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke beranda
      </Link>

      <div className="mt-6 max-w-3xl">
        <div className="flex items-center gap-2 text-primary">
          <FileText className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Dokumen Legal
          </span>
        </div>

        {page ? (
          <>
            <h1 className="mt-3 text-3xl font-bold text-slate-900">
              {page.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>Versi {page.version}</span>
              <span aria-hidden="true">&middot;</span>
              <span>Diperbarui {formatTanggal(page.updated_at)}</span>
            </div>

            <div className="mt-8 space-y-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
              {page.content
                .split(/\n\s*\n/)
                .map((block) => block.trim())
                .filter(Boolean)
                .map((block, index) => (
                  <p
                    key={index}
                    className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700"
                  >
                    {block}
                  </p>
                ))}
            </div>
          </>
        ) : (
          <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50 p-6">
            <h1 className="text-xl font-bold text-slate-900">
              Dokumen belum tersedia
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-amber-800">
              Konten halaman ini belum tersedia di database. Jalankan migrasi
              terbaru atau tambahkan data pada tabel legal_pages.
            </p>
          </div>
        )}

        <nav className="mt-8 flex flex-wrap gap-3 text-sm">
          {SAWAT_LAIN.filter((item) => item.href !== `/${currentSlug}`).map(
            (item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl border border-primary/20 bg-primary-50 px-4 py-2 font-medium text-primary transition hover:bg-primary-100"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>
      </div>
    </Container>
  );
}
