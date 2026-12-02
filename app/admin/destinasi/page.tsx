import type { ReactNode } from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

/**
 * URL lama destinasi kini dialihkan ke tab "Destinasi" di halaman Paket Tour.
 * Pengelolaan destinasi tetap memakai DestinationManager yang sama.
 */
export default function AdminDestinasiPage() {
  return (
    <Suspense fallback={null}>
      <AdminDestinasiRedirect />
    </Suspense>
  );
}

async function AdminDestinasiRedirect(): Promise<ReactNode> {
  await connection();
  await requireAdmin("/admin/destinasi");
  redirect("/admin/tour/destinasi");
  return null;
}
