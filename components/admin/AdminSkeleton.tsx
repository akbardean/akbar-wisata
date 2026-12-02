import { ListSkeleton } from "@/components/ui";

/** Skeleton bertema hijau untuk segmen /admin. */
export function AdminSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat data admin">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded-lg bg-primary-100" />
        <div className="h-4 w-72 animate-pulse rounded bg-primary-50" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/50"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/40" />
      <ListSkeleton count={rows} />
    </div>
  );
}

/** Skeleton ringkas untuk halaman tabel/kelola data. */
export function AdminTableSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat tabel">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="h-10 w-28 animate-pulse rounded-xl border border-primary-100 bg-primary-50/60"
          />
        ))}
      </div>
      <div className="h-12 animate-pulse rounded-xl border border-primary-100 bg-primary-50/50" />
      <div className="h-96 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/40" />
    </div>
  );
}

/** Skeleton untuk panel ringkasan (kartu + grafik). */
export function AdminRingkasanSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat ringkasan">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/50"
          />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-96 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/40 lg:col-span-2" />
        <div className="h-96 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/40" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-primary-100 bg-primary-50/40" />
    </div>
  );
}
