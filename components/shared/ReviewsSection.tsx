import { MessageSquare } from "lucide-react";
import { StarRating } from "@/components/shared/StarRating";
import { Skeleton } from "@/components/ui";
import { getItemReviews } from "@/lib/data/catalog";
import { formatTanggal, getInitials } from "@/lib/utils";

export function ReviewsSkeleton() {
  return (
    <section id="ulasan" className="space-y-5">
      <Skeleton className="h-6 w-40" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
    </section>
  );
}

export async function ReviewsSection({
  type,
  itemId,
}: {
  type: "bus" | "hotel" | "tour";
  itemId: string;
}) {
  const reviews = await getItemReviews(type, itemId);

  const average =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  return (
    <section id="ulasan" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Ulasan Pelanggan</h2>
          {reviews.length > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <StarRating value={average} size={16} />
              <span className="text-sm font-semibold text-slate-700">
                {average.toFixed(1)}
              </span>
              <span className="text-sm text-slate-400">
                ({reviews.length} ulasan)
              </span>
            </div>
          )}
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <MessageSquare className="h-8 w-8 text-slate-300" />
          <p className="text-sm text-slate-500">
            Belum ada ulasan untuk item ini.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {getInitials(review.profiles?.full_name ?? "Pelanggan")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {review.profiles?.full_name ?? "Pelanggan"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatTanggal(review.created_at)}
                  </p>
                </div>
                <StarRating value={review.rating} size={14} />
              </div>
              {review.comment && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {review.comment}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
