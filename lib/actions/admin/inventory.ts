"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";

/** Rentang tanggal maksimal yang boleh dibuka massal sekaligus. */
const MAX_RANGE_DAYS = 92;

function* dateRange(from: string, to: string): Generator<string> {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  for (let d = start; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    yield d.toISOString().slice(0, 10);
  }
}

function rangeCount(from: string, to: string): number {
  let n = 0;
  for (const _ of dateRange(from, to)) {
    void _;
    n += 1;
  }
  return n;
}

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");

const openBusSchema = z.object({
  bus_id: z.string().uuid("Bus tidak valid"),
  from: dateString,
  to: dateString,
  seats_total: z.coerce.number().int().min(0).max(200),
});

export type OpenBusDatesInput = z.input<typeof openBusSchema>;

/** Buka rentang tanggal untuk satu bus (aksi massal) + set kuota kursi. */
export async function openBusDates(
  input: OpenBusDatesInput,
): Promise<AdminActionResult> {
  const parsed = openBusSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;
  if (data.to < data.from) return { error: "Rentang tanggal tidak valid." };
  if (rangeCount(data.from, data.to) > MAX_RANGE_DAYS) {
    return { error: `Rentang maksimal ${MAX_RANGE_DAYS} hari sekaligus.` };
  }

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const rows = Array.from(dateRange(data.from, data.to)).map((travel_date) => ({
    bus_id: data.bus_id,
    travel_date,
    seats_total: data.seats_total,
    is_open: true,
  }));

  const { error } = await ctx.supabase
    .from("bus_inventory")
    .upsert(rows, { onConflict: "bus_id,travel_date" });
  if (error) return { error: `Gagal membuka tanggal: ${error.message}` };

  await logAdminAction(ctx.supabase, "inventory-open-bus", "bus_inventory", data.bus_id);
  revalidatePath("/admin/stok");
  return { success: `${rows.length} tanggal dibuka untuk bus.` };
}

const updateBusSchema = z.object({
  id: z.string().uuid("Data tidak valid"),
  seats_total: z.coerce.number().int().min(0).max(200).optional(),
  is_open: z.boolean().optional(),
});

export async function updateBusInventoryRow(
  input: z.input<typeof updateBusSchema>,
): Promise<AdminActionResult> {
  const parsed = updateBusSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const update: { seats_total?: number; is_open?: boolean } = {};
  if (data.seats_total !== undefined) update.seats_total = data.seats_total;
  if (data.is_open !== undefined) update.is_open = data.is_open;
  if (Object.keys(update).length === 0) return { success: "Tidak ada perubahan." };

  const { data: row } = await ctx.supabase
    .from("bus_inventory")
    .select("seats_booked")
    .eq("id", data.id)
    .maybeSingle();
  if (!row) return { error: "Baris inventori tidak ditemukan." };
  if (
    data.seats_total !== undefined &&
    data.seats_total < row.seats_booked
  ) {
    return {
      error: `Kuota tidak bisa lebih kecil dari kursi terpakai (${row.seats_booked}).`,
    };
  }

  const { error } = await ctx.supabase
    .from("bus_inventory")
    .update(update)
    .eq("id", data.id);
  if (error) return { error: `Gagal memperbarui: ${error.message}` };

  await logAdminAction(ctx.supabase, "inventory-update-bus", "bus_inventory", data.id);
  revalidatePath("/admin/stok");
  return { success: "Inventori bus diperbarui." };
}

const openRoomSchema = z.object({
  room_id: z.string().uuid("Kamar tidak valid"),
  from: dateString,
  to: dateString,
  rooms_total: z.coerce.number().int().min(0).max(200),
  price_override: z
    .union([z.coerce.number().int().min(0), z.literal("")])
    .optional(),
});

export type OpenRoomDatesInput = z.input<typeof openRoomSchema>;

/** Buka rentang tanggal untuk satu kamar (aksi massal) + kuota + harga khusus. */
export async function openRoomDates(
  input: OpenRoomDatesInput,
): Promise<AdminActionResult> {
  const parsed = openRoomSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;
  if (data.to < data.from) return { error: "Rentang tanggal tidak valid." };
  if (rangeCount(data.from, data.to) > MAX_RANGE_DAYS) {
    return { error: `Rentang maksimal ${MAX_RANGE_DAYS} hari sekaligus.` };
  }

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const priceOverride =
    data.price_override === "" || data.price_override === undefined
      ? null
      : Number(data.price_override);

  const rows = Array.from(dateRange(data.from, data.to)).map((stay_date) => ({
    room_id: data.room_id,
    stay_date,
    rooms_total: data.rooms_total,
    price_override: priceOverride,
    is_open: true,
  }));

  const { error } = await ctx.supabase
    .from("room_inventory")
    .upsert(rows, { onConflict: "room_id,stay_date" });
  if (error) return { error: `Gagal membuka tanggal: ${error.message}` };

  await logAdminAction(ctx.supabase, "inventory-open-room", "room_inventory", data.room_id);
  revalidatePath("/admin/stok");
  return { success: `${rows.length} tanggal dibuka untuk kamar.` };
}

const updateRoomSchema = z.object({
  id: z.string().uuid("Data tidak valid"),
  rooms_total: z.coerce.number().int().min(0).max(200).optional(),
  is_open: z.boolean().optional(),
  price_override: z
    .union([z.coerce.number().int().min(0), z.literal(""), z.null()])
    .optional(),
});

export async function updateRoomInventoryRow(
  input: z.input<typeof updateRoomSchema>,
): Promise<AdminActionResult> {
  const parsed = updateRoomSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const data = parsed.data;

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const update: {
    rooms_total?: number;
    is_open?: boolean;
    price_override?: number | null;
  } = {};
  if (data.rooms_total !== undefined) update.rooms_total = data.rooms_total;
  if (data.is_open !== undefined) update.is_open = data.is_open;
  if (data.price_override !== undefined) {
    update.price_override =
      data.price_override === "" || data.price_override === null
        ? null
        : Number(data.price_override);
  }
  if (Object.keys(update).length === 0) return { success: "Tidak ada perubahan." };

  const { data: row } = await ctx.supabase
    .from("room_inventory")
    .select("rooms_booked")
    .eq("id", data.id)
    .maybeSingle();
  if (!row) return { error: "Baris inventori tidak ditemukan." };
  if (data.rooms_total !== undefined && data.rooms_total < row.rooms_booked) {
    return {
      error: `Kuota tidak bisa lebih kecil dari kamar terpakai (${row.rooms_booked}).`,
    };
  }

  const { error } = await ctx.supabase
    .from("room_inventory")
    .update(update)
    .eq("id", data.id);
  if (error) return { error: `Gagal memperbarui: ${error.message}` };

  await logAdminAction(ctx.supabase, "inventory-update-room", "room_inventory", data.id);
  revalidatePath("/admin/stok");
  return { success: "Inventori kamar diperbarui." };
}

const deleteBusSchema = z.object({ id: z.string().uuid() });

/** Hapus baris inventori (mis. salah input) selama belum ada terpakai. */
export async function deleteInventoryRow(
  kind: "bus" | "room",
  id: string,
): Promise<AdminActionResult> {
  const parsed = deleteBusSchema.safeParse({ id });
  if (!parsed.success) return { error: "Data tidak valid." };

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const table = kind === "bus" ? "bus_inventory" : "room_inventory";
  const bookedColumn = kind === "bus" ? "seats_booked" : "rooms_booked";

  const { data: row } = await ctx.supabase
    .from(table)
    .select(`id, ${bookedColumn}`)
    .eq("id", id)
    .maybeSingle();
  const booked = row
    ? Number((row as unknown as Record<string, unknown>)[bookedColumn] ?? 0)
    : 0;
  if (booked > 0) {
    return { error: "Tidak bisa dihapus: sudah ada pesanan terpakai. Tutup saja tanggalnya." };
  }

  const { error } =
    kind === "bus"
      ? await ctx.supabase.from("bus_inventory").delete().eq("id", id)
      : await ctx.supabase.from("room_inventory").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus: ${error.message}` };

  await logAdminAction(ctx.supabase, "inventory-delete", table, id);
  revalidatePath("/admin/stok");
  return { success: "Baris inventori dihapus." };
}
