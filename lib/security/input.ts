import { z } from "zod";

export const uuidSchema = z.string().uuid();

/**
 * Bersihkan nilai sebelum disisipkan ke filter `.or()` PostgREST.
 * Karakter yang punya arti khusus (` , ( ) % \`) dibuang.
 */
export function safePostgrestValue(value: string): string {
  return value.replace(/[,()%\\]/g, "").trim();
}
