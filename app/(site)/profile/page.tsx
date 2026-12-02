import { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Phone } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PhoneVerification } from "@/components/auth/PhoneVerification";
import { Badge } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { SITE_NAME } from "@/lib/constants";
import { formatTanggal, maskPhone } from "@/lib/utils";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: `Profil Saya | ${SITE_NAME}`,
};

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  await connection();

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <Container className="py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Profil Saya</h1>
        <p className="text-sm text-slate-500">
          Kelola data pribadi dan pengaturan keamanan akun Anda.
        </p>
      </div>

      <div className="mt-6">
        {user.profile?.phone_verified_at ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-100 bg-primary-50/60 p-4">
            <div>
              <p className="flex flex-wrap items-center gap-2 font-semibold text-primary-900">
                <Phone className="h-4 w-4" /> Nomor Telepon
                <Badge variant="success">Terverifikasi</Badge>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {maskPhone(user.profile.phone)}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Diverifikasi pada {formatTanggal(user.profile.phone_verified_at)}
            </p>
          </div>
        ) : (
          <PhoneVerification
            compact
            autoRedirect={false}
            redirectTo="/profile"
            initialPhone={user.profile?.phone}
          />
        )}
      </div>

      <div className="mt-8">
        <ProfileForm profile={user.profile} email={user.email} />
      </div>
    </Container>
  );
}

function ProfileSkeleton() {
  return (
    <Container className="py-10">
      <div className="space-y-2">
        <div className="h-7 w-40 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </Container>
  );
}
