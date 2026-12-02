/**
 * Kolom booking + join terminal untuk halaman pembayaran/riwayat.
 * Satu query saja (tanpa N+1); snapshot di `details` tetap menjadi
 * sumber utama untuk voucher/email.
 */

/** Semua kolom tabel `bookings` (dipakai voucher, email, dan halaman detail). */
export const BOOKING_FIELDS =
  "id, user_id, type, item_id, item_name, start_date, end_date, quantity, total_price, status, details, discount_id, discount_amount, final_price, payment_status, payment_method, order_id, snap_token, paid_at, payment_expires_at, pickup_address, pickup_city, pickup_notes, pickup_lat, pickup_lng, pickup_time, fulfillment_status, partner_name, partner_booking_code, admin_notes, confirmed_at, confirmed_by, terms_accepted, terms_accepted_at, terms_version, inventory_released, boarding_terminal_id, dropoff_terminal_id, refund_status, refund_reason, refund_notes, refund_account, refunded_at, created_at";

const TERMINAL_FIELDS = "id, city, name, address, lat, lng, maps_url, notes";

export const BOOKING_WITH_TERMINALS_SELECT = `${BOOKING_FIELDS}, boarding_terminal:bus_terminals!bookings_boarding_terminal_id_fkey(${TERMINAL_FIELDS}), dropoff_terminal:bus_terminals!bookings_dropoff_terminal_id_fkey(${TERMINAL_FIELDS})`;
