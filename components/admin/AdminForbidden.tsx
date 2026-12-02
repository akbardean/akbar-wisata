import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui";

export function AdminForbidden() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Anda tidak memiliki akses
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Halaman ini hanya untuk administrator. Jika Anda merasa ini keliru,
            hubungi pengelola aplikasi.
          </p>
          <Link href="/" className="mt-6">
            <Button variant="outline">Kembali ke Beranda</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
