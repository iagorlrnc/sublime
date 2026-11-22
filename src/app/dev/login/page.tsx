import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertTriangle } from "lucide-react";
import { PlatformLogo } from "@/components/Logo";
import { LoginForm } from "@/components/admin/LoginForm";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { appUrl } from "@/lib/tenant";

export const metadata: Metadata = {
  title: "Painel dev",
  robots: { index: false, follow: false },
};

export default function DevLoginPage() {
  const configured = isSupabaseConfigured();
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-6 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <PlatformLogo light />
          <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-ink-950">DEV</span>
        </div>
        <div className="card p-7">
          <h1 className="text-2xl font-black">Controle da plataforma</h1>
          <p className="mt-1 mb-6 text-sm text-slate-500">Acesso restrito à equipe da plataforma.</p>
          {!configured && (
            <div className="mb-5 flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p>Configure o Supabase no .env.local para entrar.</p>
            </div>
          )}
          <Suspense>
            <LoginForm disabled={!configured} recoverHref={appUrl("/recuperar-senha")} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
