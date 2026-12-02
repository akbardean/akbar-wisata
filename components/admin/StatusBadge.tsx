import { Badge } from "@/components/ui";
import { statusLabel } from "@/lib/utils";

type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "outline";

export function BookingStatusBadge({ status }: { status: string }) {
  const variants: Record<string, BadgeVariant> = {
    pending: "warning",
    dikonfirmasi: "info",
    selesai: "success",
    dibatalkan: "danger",
  };
  return (
    <Badge variant={variants[status] ?? "outline"}>{statusLabel(status)}</Badge>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <Badge variant={active ? "success" : "outline"}>
      {active ? "Aktif" : "Nonaktif"}
    </Badge>
  );
}

export function DiscountStatusBadge({ status }: { status: string }) {
  const variants: Record<string, BadgeVariant> = {
    aktif: "success",
    dijadwalkan: "info",
    berakhir: "danger",
    nonaktif: "outline",
  };
  const labels: Record<string, string> = {
    aktif: "Aktif",
    dijadwalkan: "Dijadwalkan",
    berakhir: "Berakhir",
    nonaktif: "Nonaktif",
  };
  return (
    <Badge variant={variants[status] ?? "outline"}>
      {labels[status] ?? status}
    </Badge>
  );
}

export function CsStatusBadge({ status }: { status: string }) {
  const variants: Record<string, BadgeVariant> = {
    baru: "warning",
    dibaca: "info",
    dibalas: "success",
    selesai: "outline",
  };
  const labels: Record<string, string> = {
    baru: "Baru",
    dibaca: "Dibaca",
    dibalas: "Dibalas",
    selesai: "Selesai",
  };
  return (
    <Badge variant={variants[status] ?? "outline"}>
      {labels[status] ?? status}
    </Badge>
  );
}
