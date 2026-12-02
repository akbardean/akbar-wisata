import type { PaymentStatus } from "@/types";

/**
 * Petakan status transaksi Midtrans ke payment_status aplikasi.
 * null = status belum final (mis. capture dengan fraud_status challenge),
 * sehingga tidak ada perubahan yang disimpan.
 */
export function mapMidtransToPayment(
  transactionStatus: string | undefined | null,
  fraudStatus: string | undefined | null,
): PaymentStatus | null {
  switch (transactionStatus) {
    case "settlement":
      return "paid";
    case "capture":
      return fraudStatus === "accept" ? "paid" : null;
    case "pending":
      return "unpaid";
    case "deny":
    case "cancel":
    case "failure":
      return "failed";
    case "expire":
      return "expired";
    case "refund":
    case "partial_refund":
      return "refunded";
    default:
      return null;
  }
}
