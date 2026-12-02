"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";
import { safePostgrestValue, uuidSchema } from "@/lib/security/input";
import { terminalSchema, type TerminalInput } from "@/lib/validations/admin";

function blank(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

function numberOrNull(value: string | undefined | null): number | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function revalidateTerminal() {
  updateTag("bus_terminals");
  revalidateTag("bus_terminals", "max");
  updateTag("buses");
  revalidateTag("buses", "max");
  revalidatePath("/admin/terminal");
  revalidatePath("/admin/bus");
  revalidatePath("/bus");
}

export async function saveTerminal(
  input: TerminalInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = terminalSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  if (!parsed.data.is_active && parsed.data.is_primary) {
    return { error: "Terminal nonaktif tidak bisa dijadikan terminal utama." };
  }

  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    city: parsed.data.city,
    name: parsed.data.name,
    address: blank(parsed.data.address),
    lat: numberOrNull(parsed.data.lat),
    lng: numberOrNull(parsed.data.lng),
    maps_url: blank(parsed.data.maps_url),
    notes: blank(parsed.data.notes),
    is_active: parsed.data.is_active,
  };

  // Simpan dulu tanpa is_primary agar partial unique index kota tidak
  // bentrok; status utama diatur setelah baris tersimpan.
  const { data: saved, error } = id
    ? await ctx.supabase
        .from("bus_terminals")
        .update({ ...payload, is_primary: false })
        .eq("id", id)
        .select("id")
        .maybeSingle()
    : await ctx.supabase
        .from("bus_terminals")
        .insert({ ...payload, is_primary: false })
        .select("id")
        .single();

  if (error) {
    if (error.code === "23505") {
      return {
        error:
          "Terminal dengan nama yang sama sudah ada di kota ini. Gunakan nama berbeda.",
      };
    }
    return { error: `Gagal menyimpan terminal: ${error.message}` };
  }
  if (!saved?.id) return { error: "Terminal tidak ditemukan." };

  if (parsed.data.is_primary) {
    const { error: clearError } = await ctx.supabase
      .from("bus_terminals")
      .update({ is_primary: false })
      .eq("city", payload.city)
      .neq("id", saved.id);
    if (clearError) {
      return {
        error: `Gagal mengatur terminal utama: ${clearError.message}`,
      };
    }

    const { error: primaryError } = await ctx.supabase
      .from("bus_terminals")
      .update({ is_primary: true })
      .eq("id", saved.id);
    if (primaryError) {
      return {
        error: `Gagal menjadikan terminal utama: ${primaryError.message}`,
      };
    }
  }

  await logAdminAction(
    ctx.supabase,
    id ? "update" : "create",
    "bus_terminals",
    saved.id,
  );
  revalidateTerminal();
  return {
    success: id ? "Terminal diperbarui." : "Terminal ditambahkan.",
  };
}

export async function toggleTerminal(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { data: terminal, error: fetchError } = await ctx.supabase
    .from("bus_terminals")
    .select("id, is_primary")
    .eq("id", id)
    .maybeSingle();
  if (fetchError) {
    return { error: `Gagal memuat terminal: ${fetchError.message}` };
  }
  if (!terminal) return { error: "Terminal tidak ditemukan." };
  if (!isActive && terminal.is_primary) {
    return {
      error:
        "Terminal ini adalah terminal utama kota. Jadikan terminal lain sebagai utama sebelum menonaktifkannya.",
    };
  }

  const { error } = await ctx.supabase
    .from("bus_terminals")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "bus_terminals", id);
  revalidateTerminal();
  return { success: isActive ? "Terminal diaktifkan." : "Terminal dinonaktifkan." };
}

export async function deleteTerminal(id: string): Promise<AdminActionResult> {
  if (!uuidSchema.safeParse(id).success) {
    return { error: "Terminal tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  // Nilai sudah tervalidasi UUID; sanitasi tambahan untuk filter `.or()`.
  const safeId = safePostgrestValue(id);

  const [boarding, dropoff, bookings] = await Promise.all([
    ctx.supabase
      .from("buses")
      .select("id", { count: "exact", head: true })
      .eq("boarding_terminal_id", id),
    ctx.supabase
      .from("buses")
      .select("id", { count: "exact", head: true })
      .eq("dropoff_terminal_id", id),
    ctx.supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .or(`boarding_terminal_id.eq.${safeId},dropoff_terminal_id.eq.${safeId}`),
  ]);

  const error = boarding.error ?? dropoff.error ?? bookings.error;
  if (error) return { error: `Gagal memeriksa pemakaian terminal: ${error.message}` };

  if ((boarding.count ?? 0) + (dropoff.count ?? 0) + (bookings.count ?? 0) > 0) {
    return {
      error:
        "Terminal sudah dipakai jadwal atau pesanan. Nonaktifkan terminal ini agar riwayat tetap utuh.",
    };
  }

  const { error: deleteError } = await ctx.supabase
    .from("bus_terminals")
    .delete()
    .eq("id", id);
  if (deleteError) {
    return { error: `Gagal menghapus terminal: ${deleteError.message}` };
  }

  await logAdminAction(ctx.supabase, "delete", "bus_terminals", id);
  revalidateTerminal();
  return { success: "Terminal dihapus." };
}
