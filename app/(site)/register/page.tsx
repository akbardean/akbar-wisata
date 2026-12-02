import { Suspense } from "react";
import { Metadata } from "next";
import { Container } from "@/components/layout/Container";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Daftar | ${SITE_NAME}`,
};

export default function RegisterPage() {
  return (
    <Container className="flex flex-1 items-center justify-center py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="space-y-1 text-center">
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Daftar Akbar Wisata
          </h1>
          <p className="text-sm text-slate-500">
            Buat akun untuk menikmati kemudahan pemesanan wisata.
          </p>
        </div>
        <Suspense fallback={null}>
          <RegisterForm />
        </Suspense>
      </div>
    </Container>
  );
}
