"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { createClient } from "@/lib/supabase/client";

export default function RecuperarSenhaPage() {
  const pathname = usePathname();
  const basePath = pathname === "/admin" || pathname.startsWith("/admin/") ? "/admin" : "";
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${basePath}/auth/confirm?next=${basePath}/perfil`,
    });
    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <LogoMark className="h-12 w-12" />
          <span className="font-display text-xl font-black tracking-[0.12em] text-brand-700">SUBLIME</span>
        </div>
        <div className="card p-7">
          {sent ? (
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h1 className="mt-4 text-xl font-extrabold">Verifique seu e-mail</h1>
              <p className="mt-2 text-sm text-slate-500">
                Se houver uma conta para <strong>{email}</strong>, você receberá um link para redefinir a senha.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold">Recuperar senha</h1>
                <p className="mt-1 text-sm text-slate-500">Informe seu e-mail para receber o link de redefinição.</p>
              </div>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input pl-10" placeholder="seu@email.com" />
              </div>
              {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={loading} className="btn btn-primary w-full">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />} Enviar link
              </button>
            </form>
          )}
        </div>
        <Link href={`${basePath}/login`} className="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Voltar para o login
        </Link>
      </div>
    </div>
  );
}
