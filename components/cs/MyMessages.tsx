import { connection } from "next/server";
import { MessageSquareReply } from "lucide-react";
import { CsStatusBadge } from "@/components/admin/StatusBadge";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTanggal } from "@/lib/utils";

/**
 * Daftar pesan CS milik user login beserta balasan admin.
 * Tidak tampil untuk tamu (login diperlukan) dan hanya baris miliknya
 * (dibatasi RLS SELECT user_id = auth.uid()).
 */
export async function MyMessages() {
  // Seleksi session & query pesan hanya boleh berjalan saat request.
  // CsPage tetap statis; komponen ini sudah berada di dalam <Suspense>.
  await connection();

  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("cs_messages")
    .select("id, subject, message, status, admin_reply, replied_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const messages = data ?? [];
  if (messages.length === 0) return null;

  return (
    <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <MessageSquareReply className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-slate-900">Pesan Saya</h2>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
          {messages.length}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Riwayat pesan yang pernah Anda kirim beserta balasan dari tim kami.
      </p>

      <ul className="mt-5 space-y-4">
        {messages.map((m) => (
          <li
            key={m.id}
            className="rounded-xl border border-slate-100 bg-slate-50/60 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {m.subject || "Pesan tanpa subjek"}
                </p>
                <p className="text-xs text-slate-400">
                  Dikirim {formatTanggal(m.created_at)}
                </p>
              </div>
              <CsStatusBadge status={m.status} />
            </div>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
              {m.message}
            </p>

            {m.admin_reply ? (
              <div className="mt-3 rounded-xl border border-primary-100 bg-primary-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Balasan Customer Service
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {m.admin_reply}
                </p>
                {m.replied_at && (
                  <p className="mt-1 text-xs text-slate-400">
                    Dibalas {formatTanggal(m.replied_at)}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                Belum ada balasan dari tim kami.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
