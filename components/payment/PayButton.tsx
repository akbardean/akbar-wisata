"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { Button, useToast } from "@/components/ui";

interface SnapCallbacks {
  onSuccess?: (result: unknown) => void;
  onPending?: (result: unknown) => void;
  onError?: (result: unknown) => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, options?: SnapCallbacks) => void;
    };
  }
}

export function PayButton({
  bookingId,
  disabled = false,
}: {
  bookingId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const hasilkan = React.useCallback(
    async (pesan: { title: string; description?: string; variant?: "success" | "error" | "info" }) => {
      toast(pesan);
      try {
        await fetch(`/api/payment/status?bookingId=${bookingId}`).catch(
          () => null,
        );
      } finally {
        router.replace(`/pembayaran/${bookingId}/selesai`);
        router.refresh();
      }
    },
    [bookingId, router, toast],
  );

  async function bayar() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const data = (await res.json()) as {
        token?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.token) {
        setError(data.error ?? "Gagal memulai pembayaran.");
        setLoading(false);
        if (data.code === "pickup_required") {
          window.dispatchEvent(new CustomEvent("open-pickup-edit"));
          document
            .getElementById("titik-penjemputan")
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        return;
      }

      if (!window.snap) {
        setError("Modul pembayaran belum siap. Muat ulang halaman.");
        setLoading(false);
        return;
      }

      window.snap.pay(data.token, {
        onSuccess: () =>
          void hasilkan({
            title: "Pembayaran berhasil",
            description: "Terima kasih! Pesanan Anda telah dikonfirmasi.",
            variant: "success",
          }),
        onPending: () =>
          void hasilkan({
            title: "Pembayaran menunggu konfirmasi",
            description: "Kami akan memperbarui status setelah pembayaran diterima.",
            variant: "info",
          }),
        onError: () =>
          void hasilkan({
            title: "Pembayaran gagal",
            description: "Silakan coba lagi.",
            variant: "error",
          }),
        onClose: () => {
          toast({
            title: "Pembayaran dibatalkan",
            description: "Anda dapat membayar kembali kapan saja.",
            variant: "info",
          });
          setLoading(false);
        },
      });
    } catch {
      setError("Terjadi kesalahan saat memproses pembayaran.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="lg"
        className="w-full justify-center"
        loading={loading}
        disabled={disabled}
        onClick={bayar}
      >
        <CreditCard className="h-4 w-4" /> Bayar Sekarang
      </Button>
      {error && (
        <p className="text-center text-xs font-medium text-red-500">{error}</p>
      )}
    </div>
  );
}
