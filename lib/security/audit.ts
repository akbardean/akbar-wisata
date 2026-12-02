import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types";

/**
 * Catat peristiwa keamanan ke security_events.
 * TIDAK boleh menerima OTP, token, password, NIK, atau nomor telepon penuh.
 * Kegagalan audit tidak boleh menggagalkan operasi utama dan tidak dicetak.
 */
export async function logSecurityEvent(input: {
  eventType: string;
  severity?: "info" | "warning" | "critical";
  actorId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  detail?: Json;
}): Promise<void> {
  try {
    const admin = getAdminClient();
    if (!admin) return;
    await admin.rpc("log_security_event", {
      p_event_type: input.eventType,
      p_severity: input.severity ?? "info",
      p_actor_id: input.actorId ?? null,
      p_target_type: input.targetType ?? null,
      p_target_id: input.targetId ?? null,
      p_detail: input.detail ?? {},
    });
  } catch {
    // Sengaja dibungkam: jangan pernah mencetak detail/stack ke log publik.
  }
}
