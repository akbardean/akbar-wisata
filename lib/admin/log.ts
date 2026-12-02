import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthSession } from "@/lib/auth";
import { logSecurityEvent } from "@/lib/security/audit";
import type { Database } from "@/types";

/**
 * Mencatat aktivitas admin ke tabel admin_logs.
 * Gagal mencatat tidak boleh menggagalkan aksi utama.
 */
export async function logAdminAction(
  supabase: SupabaseClient<Database>,
  action: string,
  entity: string,
  entityId?: string | null,
): Promise<void> {
  try {
    // Sesi di-memoize per request, jadi tidak memanggil auth berulang.
    const session = await getAuthSession();
    if (!session) return;

    await supabase.from("admin_logs").insert({
      admin_id: session.id,
      action,
      entity,
      entity_id: entityId ?? null,
    });

    await logSecurityEvent({
      eventType: "admin_action",
      severity: "info",
      actorId: session.id,
      targetType: entity,
      targetId: entityId ?? null,
      detail: { action },
    });
  } catch {
    // Jangan mencetak stack trace / detail sensitif ke log.
  }
}
