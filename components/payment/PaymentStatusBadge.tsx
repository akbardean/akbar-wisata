import { Badge } from "@/components/ui";
import { paymentStatusLabel } from "@/lib/utils";
import type { PaymentStatus } from "@/types";

type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

const VARIANTS: Record<string, BadgeVariant> = {
  unpaid: "warning",
  paid: "success",
  failed: "danger",
  expired: "outline",
  refunded: "info",
};

export function PaymentStatusBadge({
  status,
}: {
  status: PaymentStatus | string | null | undefined;
}) {
  return (
    <Badge variant={VARIANTS[status ?? "unpaid"] ?? "outline"}>
      {paymentStatusLabel(status)}
    </Badge>
  );
}
