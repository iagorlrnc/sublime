"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2, Lock, LogIn, Mail, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ disabled, recoverHref }: { disabled?: boolean; recoverHref?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // Prefixo quando acessado por caminho (/admin ou /dev); vazio nos subdomínios app.* e dev.*
  const basePath = pathname.match(/^\/(admin|dev)(?=\/|$)/)?.[0] ?? "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(params.get("erro"));
  // Senha já confirmada, falta o código do aplicativo autenticador (2FA)
  const [step, setStep] = useState<"password" | "mfa">(params.get("mfa") === "1" ? "mfa" : "password");
  const [code, setCode] = useState("");

  const goNext = () => {
    const next = params.get("next");
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : basePath || "/");
    router.refresh();
  };

  const onVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    const factor = factors?.totp.find((f) => f.status === "verified");
    if (listError || !factor) {
      setLoading(false);
      setError(listError?.message ?? "Sessão expirada. Entre novamente com e-mail e senha.");
      setStep("password");
      return;
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.replace(/D/g, "") });
    if (error) {
      setLoading(false);
      setError("Código inválido ou expirado. Confira o horário do celular e tente de novo.");
      return;
    }
    goNext();
  };

  const cancelMfa = async () => {
    await createClient().auth.signOut();
    setStep("password");
    setCode("");
    setError(null);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setLoading(false);
      setError(
        error.message === "Invalid login credentials"
          ? "E-mail ou senha incorretos."
          : error.message === "Email not confirmed"
            ? "Confirme seu e-mail antes de entrar."
            : error.message,
      );
      return;
    }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      setLoading(false);
      setStep("mfa");
      return;
    }
    goNext();
  };

  if (step === "mfa") {
    return (
      <form onSubmit={onVerify} className="space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-brand-700" />
          <div>
            <p className="font-bold text-slate-900">Verificação em duas etapas</p>
            <p className="text-sm text-slate-500">Digite o código de 6 dígitos do seu aplicativo autenticador.</p>
          </div>
        </div>
        <input
          id="mfa-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9 ]/g, ""))}
          className="input text-center font-mono text-2xl tracking-[0.5em]"
          placeholder="000000"
          aria-label="Código de verificação"
        />
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>}
        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
          {loading ? "Verificando..." : "Verificar e entrar"}
        </button>
        <button type="button" onClick={cancelMfa} className="w-full text-sm font-semibold text-slate-500 hover:text-brand-700">
          Entrar com outra conta
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <label htmlFor="email" className="label">E-mail</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input pl-10"
            placeholder="seu@email.com"
            disabled={disabled}
          />
        </div>
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium text-slate-700">Senha</label>
          <Link href={recoverHref ?? `${basePath}/recuperar-senha`} className="text-xs font-semibold text-brand-700 hover:underline">Esqueci minha senha</Link>
        </div>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input px-10"
            placeholder="••••••••"
            disabled={disabled}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>}

      <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading || disabled}>
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
        {loading ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
