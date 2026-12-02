import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Container } from "@/components/layout/Container";
import { PhoneVerification } from "@/components/auth/PhoneVerification";
import { getCurrentUser } from "@/lib/auth";
import { SITE_NAME } from "@/lib/constants";
import { safeInternalPath } from "@/lib/utils";

type SearchParams = Promise<{ redirect?: string | string[] }>;

export const metadata: Metadata = {
  title: `Verifikasi Telepon | ${SITE_NAME}`,
};

export default function VerifikasiTeleponPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<VerifikasiSkeleton />}>
      <VerifikasiContent searchParams={searchParams} />
    </Suspense>
  );
}

async function VerifikasiContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();

  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/verifikasi-telepon");

  const params = await searchParams;
  const raw = Array.isArray(params.redirect)
    ? params.redirect[0]
    : params.redirect;
  let target = safeInternalPath(raw, "/");
  if (target.startsWith("/verifikasi-telepon")) target = "/";

  if (user.profile?.phone_verified_at) redirect(target);

  return (
    <Container className="py-10">
      <div className="mx-auto max-w-xl space-y-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">
            Verifikasi Nomor Telepon
          </h1>
          <p className="text-sm text-slate-500">
            Nomor telepon terverifikasi diperlukan sebelum Anda melakukan
            pemesanan. Kami mengirim kode OTP ke WhatsApp atau SMS Anda.
          </p>
        </div>
        <PhoneVerification
          redirectTo={target}
          initialPhone={user.profile?.phone}
        />
      </div>
    </Container>
  );
}

function VerifikasiSkeleton() {
  return (
    <Container className="py-10">
      <div className="mx-auto max-w-xl space-y-3">
        <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-80 animate-pulse rounded bg-slate-100" />
        <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </Container>
  );
}
