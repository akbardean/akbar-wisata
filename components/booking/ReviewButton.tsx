"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Star } from "lucide-react";
import { Button, Modal, Textarea, useToast } from "@/components/ui";
import { RatingStars } from "@/components/admin/RatingStars";
import { submitReview } from "@/lib/actions/reviews";

export function ReviewButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [rating, setRating] = React.useState(0);
  const [comment, setComment] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (rating < 1) {
      toast({ title: "Pilih rating", variant: "error" });
      return;
    }
    setLoading(true);
    const result = await submitReview({ bookingId, rating, comment });
    setLoading(false);
    if (result.error) {
      toast({ title: "Gagal", description: result.error, variant: "error" });
      return;
    }
    toast({ title: result.success ?? "Terima kasih!", variant: "success" });
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Star className="h-4 w-4" /> Beri Ulasan
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Beri Ulasan"
        description="Bagikan pengalaman Anda untuk membantu pelanggan lain."
        className="max-w-md"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-700">Rating</p>
            <RatingStars
              value={rating}
              onChange={setRating}
              size="lg"
            />
          </div>
          <Textarea
            label="Ulasan"
            placeholder="Ceritakan pengalaman Anda..."
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={loading}>
              Kirim Ulasan
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
