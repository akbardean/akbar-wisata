"use client";

import * as React from "react";
import { Clock } from "lucide-react";

function sisaWaktu(target: number): number {
  return Math.max(target - Date.now(), 0);
}

function formatDetik(total: number): string {
  const jam = Math.floor(total / 3_600_000);
  const menit = Math.floor((total % 3_600_000) / 60_000);
  const detik = Math.floor((total % 60_000) / 1000);
  return [jam, menit, detik].map((n) => String(n).padStart(2, "0")).join(":");
}

export function PaymentCountdown({
  expiresAt,
}: {
  expiresAt: string | null | undefined;
}) {
  const target = React.useMemo(() => {
    if (!expiresAt) return null;
    const time = new Date(expiresAt).getTime();
    return Number.isFinite(time) ? time : null;
  }, [expiresAt]);

  const [remaining, setRemaining] = React.useState(() =>
    target ? sisaWaktu(target) : 0,
  );

  React.useEffect(() => {
    if (!target) return;
    const id = setInterval(() => setRemaining(sisaWaktu(target)), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (!target) return null;

  if (remaining <= 0) {
    return (
      <p className="flex items-center gap-1.5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
        <Clock className="h-4 w-4 shrink-0" /> Batas pembayaran sudah
        berakhir. Pesanan tidak dapat dibayar lagi.
      </p>
    );
  }

  return (
    <p className="flex items-center gap-1.5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
      <Clock className="h-4 w-4 shrink-0" /> Selesaikan pembayaran dalam{" "}
      <span className="font-semibold tabular-nums">
        {formatDetik(remaining)}
      </span>
    </p>
  );
}
