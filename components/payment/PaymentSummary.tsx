import { formatRupiah, formatTanggal, jumlahBayar, tipeLabel } from "@/lib/utils";
import type { Booking } from "@/types";

export function PaymentSummary({ booking }: { booking: Booking }) {
  const total = jumlahBayar(booking);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {tipeLabel(booking.type)}
        </p>
        <h2 className="mt-1 font-semibold text-slate-900">
          {booking.item_name ?? "-"}
        </h2>
        {booking.start_date && (
          <p className="mt-1 text-sm text-slate-500">
            {formatTanggal(booking.start_date)}
            {booking.end_date ? ` - ${formatTanggal(booking.end_date)}` : ""}
          </p>
        )}
        <p className="mt-1 text-sm text-slate-500">{booking.quantity} item</p>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
        <div className="flex justify-between gap-3">
          <span>Harga</span>
          <span className="text-right font-semibold text-slate-800">
            {formatRupiah(booking.total_price)}
          </span>
        </div>
        {booking.discount_amount > 0 && (
          <div className="flex justify-between gap-3 text-primary-700">
            <span>Diskon</span>
            <span className="text-right font-semibold">
              -{formatRupiah(booking.discount_amount)}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-slate-100 pt-3">
          <span className="font-semibold text-slate-800">Total Bayar</span>
          <span className="text-right text-lg font-bold text-primary">
            {formatRupiah(total)}
          </span>
        </div>
      </div>

      {booking.order_id && (
        <p className="break-all text-xs text-slate-400">
          No. Pesanan: {booking.order_id}
        </p>
      )}
    </div>
  );
}
