"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import {
  isAdminContext,
  requireAdminActionContext,
} from "@/lib/admin/action-context";
import { logAdminAction } from "@/lib/admin/log";
import type { AdminActionResult } from "@/lib/admin/types";
import { slugify } from "@/lib/utils";
import {
  busCompanySchema,
  busSchema,
  destinationSchema,
  hotelSchema,
  roomSchema,
  tourSchema,
  type BusCompanyInput,
  type BusInput,
  type DestinationInput,
  type HotelInput,
  type RoomInput,
  type TourInput,
} from "@/lib/validations/admin";
import type { Json } from "@/types";

function blank(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

function revalidateCatalog(...tags: string[]) {
  for (const tag of tags) {
    // Respons instan untuk admin yang sedang mengedit...
    updateTag(tag);
    // ...dan cache stale-while-revalidate aman lintas instance.
    revalidateTag(tag, "max");
  }
  revalidatePath("/admin");
}

// ================= DESTINATIONS =================

export async function saveDestination(
  input: DestinationInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = destinationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    name: parsed.data.name,
    slug: parsed.data.slug,
    tagline: blank(parsed.data.tagline),
    image_url: blank(parsed.data.image_url),
    is_active: parsed.data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("destinations").update(payload).eq("id", id)
    : await ctx.supabase.from("destinations").insert(payload);

  if (error) return { error: `Gagal menyimpan destinasi: ${error.message}` };

  await logAdminAction(
    ctx.supabase,
    id ? "update" : "create",
    "destinations",
    id ?? parsed.data.slug,
  );
  revalidateCatalog("destinations");
  revalidatePath("/admin/tour/destinasi");
  revalidatePath("/");
  return { success: id ? "Destinasi diperbarui." : "Destinasi ditambahkan." };
}

export async function toggleDestination(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("destinations")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "destinations", id);
  revalidateCatalog("destinations");
  revalidatePath("/admin/tour/destinasi");
  revalidatePath("/");
  return { success: isActive ? "Destinasi diaktifkan." : "Destinasi dinonaktifkan." };
}

export async function deleteDestination(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("destinations")
    .delete()
    .eq("id", id);
  if (error) return { error: `Gagal menghapus destinasi: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "destinations", id);
  revalidateCatalog("destinations");
  revalidatePath("/admin/tour/destinasi");
  revalidatePath("/");
  return { success: "Destinasi dihapus." };
}

// ================= BUS COMPANIES =================

export async function saveBusCompany(
  input: BusCompanyInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = busCompanySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    name: parsed.data.name,
    slug: slugify(parsed.data.name) || null,
    logo_url: blank(parsed.data.logo_url),
    photos: parsed.data.photos.filter(Boolean),
    is_active: parsed.data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("bus_companies").update(payload).eq("id", id)
    : await ctx.supabase.from("bus_companies").insert(payload);

  if (error) {
    if (error.code === "23505") {
      return {
        error:
          "PO dengan nama serupa sudah ada. Gunakan nama PO yang berbeda.",
      };
    }
    return { error: `Gagal menyimpan PO: ${error.message}` };
  }

  await logAdminAction(ctx.supabase, id ? "update" : "create", "bus_companies", id);
  revalidateCatalog("bus_companies", "buses");
  revalidatePath("/admin/bus");
  return { success: id ? "PO diperbarui." : "PO ditambahkan." };
}

export async function toggleBusCompany(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("bus_companies")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "bus_companies", id);
  // getBuses meng-cache join company, jadi tag `buses` ikut diinvalidasi.
  revalidateCatalog("bus_companies", "buses");
  revalidatePath("/admin/bus");
  return { success: isActive ? "PO diaktifkan." : "PO dinonaktifkan." };
}

export async function deleteBusCompany(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { count, error: countError } = await ctx.supabase
    .from("buses")
    .select("id", { count: "exact", head: true })
    .eq("company_id", id);
  if (countError) return { error: `Gagal memeriksa relasi: ${countError.message}` };
  if (count && count > 0) {
    return {
      error:
        "PO masih dipakai oleh jadwal bus. Pindahkan atau nonaktifkan PO ini terlebih dahulu.",
    };
  }

  const { error } = await ctx.supabase
    .from("bus_companies")
    .delete()
    .eq("id", id);
  if (error) return { error: `Gagal menghapus PO: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "bus_companies", id);
  revalidateCatalog("bus_companies", "buses");
  revalidatePath("/admin/bus");
  return { success: "PO dihapus." };
}

// ================= BUSES (JADWAL) =================

export async function saveBus(
  input: BusInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = busSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    name: parsed.data.name,
    class: parsed.data.class,
    origin: parsed.data.origin,
    destination: parsed.data.destination,
    departure_time: parsed.data.departure_time,
    arrival_time: parsed.data.arrival_time,
    price: parsed.data.price,
    total_seats: parsed.data.total_seats,
    company_id: blank(parsed.data.company_id),
    facilities: parsed.data.facilities,
    image_url: blank(parsed.data.image_url),
    boarding_terminal_id: blank(parsed.data.boarding_terminal_id),
    dropoff_terminal_id: blank(parsed.data.dropoff_terminal_id),
    boarding_note: blank(parsed.data.boarding_note),
    dropoff_note: blank(parsed.data.dropoff_note),
    is_active: parsed.data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("buses").update(payload).eq("id", id)
    : await ctx.supabase.from("buses").insert(payload);

  if (error) return { error: `Gagal menyimpan jadwal bus: ${error.message}` };

  await logAdminAction(ctx.supabase, id ? "update" : "create", "buses", id);
  revalidateCatalog("buses");
  revalidatePath("/admin/bus");
  revalidatePath("/bus");
  return { success: id ? "Jadwal bus diperbarui." : "Jadwal bus ditambahkan." };
}

export async function toggleBus(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("buses")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "buses", id);
  revalidateCatalog("buses");
  revalidatePath("/admin/bus");
  revalidatePath("/bus");
  return { success: isActive ? "Bus diaktifkan." : "Bus dinonaktifkan." };
}

export async function deleteBus(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { count, error: countError } = await ctx.supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("type", "bus")
    .eq("item_id", id);
  if (countError) return { error: `Gagal memeriksa relasi: ${countError.message}` };
  if (count && count > 0) {
    return {
      error:
        "Bus ini sudah pernah dipesan sehingga tidak dapat dihapus. Nonaktifkan saja agar tidak muncul lagi.",
    };
  }

  const { error } = await ctx.supabase.from("buses").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus bus: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "buses", id);
  revalidateCatalog("buses");
  revalidatePath("/admin/bus");
  revalidatePath("/bus");
  return { success: "Bus dihapus." };
}

// ================= HOTELS =================

export async function saveHotel(
  input: HotelInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = hotelSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    name: parsed.data.name,
    city: parsed.data.city,
    address: parsed.data.address,
    description: blank(parsed.data.description),
    rating: parsed.data.rating,
    facilities: parsed.data.facilities,
    image_url: blank(parsed.data.image_url),
    is_active: parsed.data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("hotels").update(payload).eq("id", id)
    : await ctx.supabase.from("hotels").insert(payload);

  if (error) return { error: `Gagal menyimpan hotel: ${error.message}` };

  await logAdminAction(ctx.supabase, id ? "update" : "create", "hotels", id);
  revalidateCatalog("hotels");
  revalidatePath("/admin/hotel");
  revalidatePath("/hotel");
  return { success: id ? "Hotel diperbarui." : "Hotel ditambahkan." };
}

export async function toggleHotel(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("hotels")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "hotels", id);
  revalidateCatalog("hotels");
  revalidatePath("/admin/hotel");
  revalidatePath("/hotel");
  return { success: isActive ? "Hotel diaktifkan." : "Hotel dinonaktifkan." };
}

export async function deleteHotel(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { count, error: countError } = await ctx.supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("type", "hotel")
    .eq("item_id", id);
  if (countError) return { error: `Gagal memeriksa relasi: ${countError.message}` };
  if (count && count > 0) {
    return {
      error:
        "Hotel ini sudah pernah dipesan sehingga tidak dapat dihapus. Nonaktifkan saja agar tidak muncul lagi.",
    };
  }

  const { error } = await ctx.supabase.from("hotels").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus hotel: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "hotels", id);
  revalidateCatalog("hotels");
  revalidatePath("/admin/hotel");
  revalidatePath("/hotel");
  return { success: "Hotel beserta kamarnya dihapus." };
}

// ================= ROOMS =================

export async function saveRoom(
  input: RoomInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = roomSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    hotel_id: parsed.data.hotel_id,
    name: parsed.data.name,
    price_per_night: parsed.data.price_per_night,
    capacity: parsed.data.capacity,
    stock: parsed.data.stock,
    image_url: blank(parsed.data.image_url),
    is_active: parsed.data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("rooms").update(payload).eq("id", id)
    : await ctx.supabase.from("rooms").insert(payload);

  if (error) return { error: `Gagal menyimpan kamar: ${error.message}` };

  await logAdminAction(ctx.supabase, id ? "update" : "create", "rooms", id);
  revalidateCatalog("hotels");
  revalidatePath("/admin/hotel");
  revalidatePath("/hotel");
  return { success: id ? "Kamar diperbarui." : "Kamar ditambahkan." };
}

export async function toggleRoom(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("rooms")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "rooms", id);
  revalidateCatalog("hotels");
  revalidatePath("/admin/hotel");
  revalidatePath("/hotel");
  return { success: isActive ? "Kamar diaktifkan." : "Kamar dinonaktifkan." };
}

export async function deleteRoom(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { count, error: countError } = await ctx.supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("type", "hotel")
    .filter("details->>room_id", "eq", id);
  if (countError) return { error: `Gagal memeriksa relasi: ${countError.message}` };
  if (count && count > 0) {
    return {
      error:
        "Kamar ini sudah pernah dipesan sehingga tidak dapat dihapus. Nonaktifkan saja.",
    };
  }

  const { error } = await ctx.supabase.from("rooms").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus kamar: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "rooms", id);
  revalidateCatalog("hotels");
  revalidatePath("/admin/hotel");
  revalidatePath("/hotel");
  return { success: "Kamar dihapus." };
}

// ================= TOUR PACKAGES =================

export async function saveTour(
  input: TourInput,
  id?: string,
): Promise<AdminActionResult> {
  const parsed = tourSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const payload = {
    slug: parsed.data.slug,
    title: parsed.data.title,
    destination: parsed.data.destination,
    duration: parsed.data.duration,
    price: parsed.data.price,
    description: blank(parsed.data.description),
    itinerary: parsed.data.itinerary as unknown as Json,
    includes: parsed.data.includes,
    excludes: parsed.data.excludes,
    image_url: blank(parsed.data.image_url),
    is_active: parsed.data.is_active,
  };

  const { error } = id
    ? await ctx.supabase.from("tour_packages").update(payload).eq("id", id)
    : await ctx.supabase.from("tour_packages").insert(payload);

  if (error) {
    if (error.code === "23505") {
      return { error: "Slug sudah dipakai paket lain. Gunakan slug yang unik." };
    }
    return { error: `Gagal menyimpan paket tour: ${error.message}` };
  }

  await logAdminAction(ctx.supabase, id ? "update" : "create", "tour_packages", id);
  revalidateCatalog("tours");
  revalidatePath("/admin/tour");
  revalidatePath("/tour");
  return { success: id ? "Paket tour diperbarui." : "Paket tour ditambahkan." };
}

export async function toggleTour(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { error } = await ctx.supabase
    .from("tour_packages")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await logAdminAction(ctx.supabase, "toggle", "tour_packages", id);
  revalidateCatalog("tours");
  revalidatePath("/admin/tour");
  revalidatePath("/tour");
  return { success: isActive ? "Paket tour diaktifkan." : "Paket tour dinonaktifkan." };
}

export async function deleteTour(id: string): Promise<AdminActionResult> {
  const ctx = await requireAdminActionContext();
  if (!isAdminContext(ctx)) return ctx;

  const { count, error: countError } = await ctx.supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("type", "tour")
    .eq("item_id", id);
  if (countError) return { error: `Gagal memeriksa relasi: ${countError.message}` };
  if (count && count > 0) {
    return {
      error:
        "Paket tour ini sudah pernah dipesan sehingga tidak dapat dihapus. Nonaktifkan saja.",
    };
  }

  const { error } = await ctx.supabase
    .from("tour_packages")
    .delete()
    .eq("id", id);
  if (error) return { error: `Gagal menghapus paket tour: ${error.message}` };

  await logAdminAction(ctx.supabase, "delete", "tour_packages", id);
  revalidateCatalog("tours");
  revalidatePath("/admin/tour");
  revalidatePath("/tour");
  return { success: "Paket tour dihapus." };
}
