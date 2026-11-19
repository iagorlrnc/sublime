import Image from "next/image";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertTriangle } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { LoginForm } from "@/components/admin/LoginForm";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import heroBg from "../../../../public/images/hero.png";

export const metadata: Metadata = {
  title: "Entrar no painel",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
        <Image src={heroBg} alt="" fill sizes="50vw" className="object-cover opacity-40" priority />
        <div className="absolute inset-0 bg-gradient-to-br from-brand-800/80 via-ink-950/80 to-ink-950" />
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <LogoMark className="h-12 w-12" />
            <span className="font-display text-xl font-black tracking-[0.12em]">SUBLIME</span>
          </div>
          <div>
            <h1 className="max-w-md text-4xl leading-tight font-black text-white">Painel administrativo</h1>
            <p className="mt-4 max-w-md text-lg text-brand-100">
              Gerencie produtos, tabelas de medidas, orçamentos, banners e todas as informações da vitrine em um só lugar.
            </p>
          </div>
          <p className="text-sm text-brand-200">© {new Date().getFullYear()} Sublime · Área restrita</p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="h-12 w-12" />
            <span className="font-display text-xl font-black tracking-[0.12em] text-brand-700">SUBLIME</span>
          </div>
          <h2 className="text-3xl font-black">Bem-vindo de volta</h2>
          <p className="mt-2 text-slate-500">Entre com suas credenciais para acessar o painel.</p>

          {!configured && (
            <div className="mt-6 flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p>
                O Supabase ainda não foi configurado. Preencha <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> no arquivo <code className="font-mono">.env.local</code>.
              </p>
            </div>
          )}

          <div className="card mt-8 p-7">
            <Suspense>
              <LoginForm disabled={!configured} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
