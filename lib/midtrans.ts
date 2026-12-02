import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { CoreApi, Snap } from "midtrans-client";

function isProduction(): boolean {
  return process.env.MIDTRANS_IS_PRODUCTION === "true";
}

function serverKey(): string | null {
  const key = process.env.MIDTRANS_SERVER_KEY;
  return key && key.trim() !== "" ? key : null;
}

export function midtransClientKey(): string | null {
  const key = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  return key && key.trim() !== "" ? key : null;
}

export function midtransConfigured(): boolean {
  return serverKey() !== null;
}

/** true bila pembayaran siap dipakai (server key + client key tersedia). */
export function midtransReady(): boolean {
  return midtransConfigured() && midtransClientKey() !== null;
}

export function snapScriptUrl(): string {
  return isProduction()
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
}

export interface SnapItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface CreateSnapInput {
  orderId: string;
  grossAmount: number;
  items: SnapItem[];
  customer: { firstName: string; email?: string; phone?: string };
  customField1?: string;
}

export interface SnapResult {
  token?: string;
  redirect_url?: string;
  error?: string;
}

function createSnapClient(): Snap | null {
  const key = serverKey();
  if (!key) return null;
  return new Snap({
    isProduction: isProduction(),
    serverKey: key,
    clientKey: midtransClientKey() ?? "",
  });
}

export async function createSnapTransaction(
  input: CreateSnapInput,
): Promise<SnapResult> {
  const snap = createSnapClient();
  if (!snap) return { error: "Pembayaran belum dikonfigurasi." };

  try {
    const result = await snap.createTransaction({
      transaction_details: {
        order_id: input.orderId,
        gross_amount: input.grossAmount,
      },
      item_details: input.items.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
      })),
      customer_details: {
        first_name: input.customer.firstName,
        email: input.customer.email,
        phone: input.customer.phone,
      },
      custom_field1: input.customField1,
      expiry: { duration: 24, unit: "hour" },
    });
    return { token: result.token, redirect_url: result.redirect_url };
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Gagal menghubungi Midtrans. Coba lagi.";
    return { error: `Transaksi ditolak: ${message}` };
  }
}

export interface MidtransStatusResult {
  ok: boolean;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  gross_amount?: string;
  status_code?: string;
  signature_key?: string;
  order_id?: string;
  transaction_id?: string;
  error?: string;
}

/** Ambil status transaksi terbaru dari Midtrans (Core API). */
export async function getMidtransStatus(
  orderId: string,
): Promise<MidtransStatusResult> {
  const key = serverKey();
  if (!key) {
    return { ok: false, error: "Pembayaran belum dikonfigurasi." };
  }

  const core = new CoreApi({
    isProduction: isProduction(),
    serverKey: key,
    clientKey: midtransClientKey() ?? "",
  });

  try {
    const status = await core.transaction.status(orderId);
    return {
      ok: true,
      transaction_status: status.transaction_status,
      fraud_status: status.fraud_status,
      payment_type: status.payment_type,
      gross_amount: status.gross_amount,
      status_code: status.status_code,
      signature_key: status.signature_key,
      order_id: status.order_id,
      transaction_id: status.transaction_id,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Gagal menghubungi Midtrans.";
    return { ok: false, error: message };
  }
}

export function verifyMidtransSignature(payload: {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
}): boolean {
  const key = serverKey();
  if (!key) return false;
  const { order_id, status_code, gross_amount, signature_key } = payload;
  if (!order_id || !status_code || !gross_amount || !signature_key) {
    return false;
  }
  const raw = `${order_id}${status_code}${gross_amount}${key}`;
  const expected = createHash("sha512").update(raw).digest("hex");
  const received = Buffer.from(signature_key);
  const calculated = Buffer.from(expected);
  return (
    received.length === calculated.length && timingSafeEqual(received, calculated)
  );
}
