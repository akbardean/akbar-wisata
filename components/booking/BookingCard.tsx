import Link from "next/link";
import {
  Bus as BusIcon,
  Hotel as HotelIcon,
  Palmtree,
  CalendarDays,
  Users,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { cancelBooking } from "@/lib/actions/booking";
import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge";
import { ReviewButton } from "@/components/booking/ReviewButton";
import { BookingTerminalInfo } from "@/components/booking/BookingTerminalInfo";
import {
  formatJadwalJemput,
  formatRupiah,
  formatTanggal,
  jumlahBayar,
  paymentKedaluwarsa,
  statusLabel,
  tipeLabel,
} from "@/lib/utils";
import type {
  BookingWithTerminals,
  BusBookingDetails,
  HotelBookingDetails,
  TourBookingDetails,
} from "@/types";

const STATUS_VARIANT = {
  pending: "warning",
  dikonfirmasi: "info",
  selesai: "success",
  dibatalkan: "danger",
} as const;

const TYPE_ICON = {
  bus: BusIcon,
  hotel: HotelIcon,
  tour: Palmtree,
} as const;

export function BookingCard({
  booking,
  reviewed = false,
}: {
  booking: BookingWithTerminals;
  reviewed?: boolean;
}) {
  const Icon = TYPE_ICON[booking.type];
  const variant = STATUS_VARIANT[booking.status];
  const bayar = jumlahBayar(booking);
  const sudahBayar = booking.payment_status === "paid";
  const paymentExpired = paymentKedaluwarsa(booking.payment_expires_at);
  const canPayNow =
    booking.status === "pending" && !sudahBayar && !paymentExpired;

  let info = "";
  if (booking.type === "bus") {
    const d = booking.details as unknown as BusBookingDetails | null;
    info = d?.seats?.length ? `Kursi ${d.seats.join(", ")}` : "";
  } else if (booking.type === "hotel") {
    const d = booking.details as unknown as HotelBookingDetails | null;
    info = d ? `${d.room_name} · ${d.nights} malam` : "";
  } else {
    const d = booking.details as unknown as TourBookingDetails | null;
    const pickupCity = booking.pickup_city?.trim();
    const pickupAddr = booking.pickup_address?.trim();
    const pickupTime = booking.pickup_time;
    if (pickupCity || pickupAddr || pickupTime) {
      const parts = [pickupCity, pickupAddr].filter(Boolean).join(" — ");
      const jadwal = formatJadwalJemput(booking.start_date, pickupTime);
      const jamText = jadwal
        ? `Jemput: ${jadwal}`
        : pickupTime
          ? `Jemput ${pickupTime}`
          : null;
      info = [parts || null, jamText]
        .filter((x): x is string => !!x)
        .join(" · ");
    } else {
      info = d ? `${d.participants} peserta` : "";
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
        <Icon className="h-6 w-6" />
      </span>

      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{tipeLabel(booking.type)}</Badge>
          <Badge variant={variant}>{statusLabel(booking.status)}</Badge>
          <PaymentStatusBadge status={booking.payment_status} />
        </div>
        <h3 className="mt-2 font-semibold text-slate-900">
          {booking.item_name ?? "-"}
        </h3>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          {booking.start_date && (
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatTanggal(booking.start_date)}
              {booking.end_date ? ` - ${formatTanggal(booking.end_date)}` : ""}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> {booking.quantity} item
          </span>
          {info && <span>{info}</span>}
        </div>
        <BookingTerminalInfo booking={booking} variant="compact" />
      </div>

      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
        <div className="text-right">
          <p className="text-xs text-slate-400">Total</p>
          {booking.discount_amount > 0 && (
            <p className="text-xs text-slate-400 line-through">
              {formatRupiah(booking.total_price)}
            </p>
          )}
          <p className="text-lg font-bold text-primary">{formatRupiah(bayar)}</p>
          {booking.discount_amount > 0 && (
            <p className="text-[11px] font-medium text-primary-700">
              Hemat {formatRupiah(booking.discount_amount)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {sudahBayar && (
            <Link href={`/pembayaran/${booking.id}/selesai`}>
              <Button variant="outline" size="sm">
                Lihat Detail
              </Button>
            </Link>
          )}
          {canPayNow && (
            <Link href={`/pembayaran/${booking.id}`}>
              <Button size="sm">Bayar Sekarang</Button>
            </Link>
          )}
          {booking.status === "pending" && !sudahBayar && paymentExpired && (
            <span className="text-xs font-medium text-slate-400">
              Kedaluwarsa
            </span>
          )}
          {booking.status === "pending" && !sudahBayar && (
            <form action={cancelBooking}>
              <input type="hidden" name="bookingId" value={booking.id} />
              <Button type="submit" variant="outline" size="sm">
                Batalkan
              </Button>
            </form>
          )}
          {booking.status === "selesai" && sudahBayar && !reviewed && (
            <ReviewButton bookingId={booking.id} />
          )}
        </div>
      </div>
    </div>
  );
}
