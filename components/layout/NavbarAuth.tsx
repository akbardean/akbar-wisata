import Link from "next/link";
import { connection } from "next/server";
import { Button } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { UserMenu } from "./UserMenu";

export async function NavbarAuth() {
  // Tunda eksekusi ke waktu request: auth-js memanggil Date.now()
  // (validasi expiry token), yang tidak boleh dijalankan saat prerender.
  // Berada di dalam <Suspense> (app/layout.tsx & Navbar), jadi shell statis
  // tetap memakai fallback tanpa mengubah tampilan.
  await connection();

  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/login">
          <Button variant="ghost" size="sm">
            Masuk
          </Button>
        </Link>
        <Link href="/register">
          <Button size="sm">Daftar</Button>
        </Link>
      </div>
    );
  }

  const name = user.profile?.full_name ?? user.email ?? "Pengguna";

  return (
    <UserMenu
      name={name}
      email={user.email ?? ""}
      avatarUrl={user.profile?.avatar_url ?? null}
      role={user.profile?.role ?? null}
    />
  );
}
