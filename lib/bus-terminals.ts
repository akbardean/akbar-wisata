import type { BookingTerminalSnapshot, BusTerminalRef } from "@/types";

/** Bentuk minimum terminal untuk ditampilkan (snapshot booking atau hasil join). */
export interface TerminalLike {
  name: string;
  city?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  maps_url?: string | null;
  notes?: string | null;
}

export function asTerminalLike(
  value: BusTerminalRef | BookingTerminalSnapshot | null | undefined,
): TerminalLike | null {
  if (!value || !value.name) return null;
  return value;
}

/**
 * Prioritas: maps_url tersimpan > koordinat > pencarian Google Maps
 * dari nama + kota. Tidak pernah mengarang koordinat.
 */
export function terminalMapsUrl(
  terminal: TerminalLike | null | undefined,
): string | null {
  if (!terminal) return null;
  const saved = terminal.maps_url?.trim();
  if (saved) return saved;
  if (
    typeof terminal.lat === "number" &&
    typeof terminal.lng === "number" &&
    Number.isFinite(terminal.lat) &&
    Number.isFinite(terminal.lng)
  ) {
    return `https://www.google.com/maps?q=${terminal.lat},${terminal.lng}`;
  }
  const query = [terminal.name, terminal.city].filter(Boolean).join(" ");
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function terminalAddress(
  terminal: TerminalLike | null | undefined,
): string | null {
  const address = terminal?.address?.trim();
  return address ? address : null;
}
