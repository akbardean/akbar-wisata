"use client";

import { useToday } from "@/hooks/useToday";
import { formatTanggal } from "@/lib/utils";

export function TodayDate({ className }: { className?: string }) {
  const today = useToday();

  return (
    <span className={className}>
      {today ? formatTanggal(today) : "Hari ini"}
    </span>
  );
}
