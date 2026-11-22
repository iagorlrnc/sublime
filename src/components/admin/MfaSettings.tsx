"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Factor = { id: string; status: string; friendly_name?: string | null; created_at: string };
type Enrollment = { factorId: string; qr: string; secret: string };

/**
 * Verificação em duas etapas (TOTP) com Google Authenticator, Microsoft Authenticator, Authy etc.
 * Usa o MFA nativo do Supabase Auth — depois de ativado, o login pede o código a cada sessão.
 */
export function MfaSettings() {
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await createClient().auth.mfa.listFactors();
    if (error) setError(error.message);
    setFactors((data?.totp ?? []).filter((f) => f.status === "verified") as Factor[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const start = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    const supabase = createClient();
    // Remove tentativas anteriores não concluídas (o Supabase não deixa repetir o nome)
    const { data: all } = await supabase.auth.mfa.listFactors();
    for (const f of all?.all ?? []) {
      if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Autenticador ${new Date().toLocaleDateString("pt-BR")}`,
    });
    setBusy(false);
    if (error || !data) {
      setError(
        error?.message?.includes("disabled")
          ? "O MFA (TOTP) está desativado no Supabase. Ative em Authentication > Multi-Factor."
          : (error?.message ?? "Não foi possível iniciar."),
      );
      return;
    }
    setEnrollment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.mfa.challengeAndVerify({
      factorId: enrollment.factorId,
      code: code.replace(/\D/g, ""),
    });
    setBusy(false);
    if (error) {
      setError("Código inválido. Confira se o horário do celular está automático e tente de novo.");
      return;
    }
    setEnrollment(null);
    setCode("");
    setMessage("Verificação em duas etapas ativada! O próximo login vai pedir o código do aplicativo.");
    await load();
  };

  const cancel = async () => {
    if (enrollment) await createClient().auth.mfa.unenroll({ factorId: enrollment.factorId });
    setEnrollment(null);
    setCode("");
    setError(null);
  };

  const disable = async (factorId: string) => {
    if (!window.confirm("Desativar a verificação em duas etapas? Sua conta ficará protegida só pela senha.")) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.mfa.unenroll({ factorId });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setMessage("Verificação em duas etapas desativada.");
    await load();
  };

  const active = (factors?.length ?? 0) > 0;

  return (
    <section className="card max-w-4xl space-y-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Smartphone className="h-5 w-5 text-brand-700" /> Verificação em duas etapas (2FA)
        </h2>
        {factors !== null && (
          <span
            className={`badge ${active ? "bg-emerald-100 text-emerald-700 ring-emerald-200" : "bg-amber-100 text-amber-700 ring-amber-200"}`}
          >
            {active ? "Ativada" : "Desativada"}
          </span>
        )}
      </div>
      <p className="text-sm text-slate-500">
        Além da senha, o login passa a pedir um código de 6 dígitos gerado no celular (Google Authenticator, Microsoft
        Authenticator, Authy…). Recomendado para todos os administradores.
      </p>

      {message && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200">{message}</p>}
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>}

      {factors === null ? (
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      ) : enrollment ? (
        <form onSubmit={confirm} className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR em data URL gerado pelo Supabase */}
          <img src={enrollment.qr} alt="QR Code para o aplicativo autenticador" className="h-44 w-44 rounded-xl bg-white p-2 ring-1 ring-slate-200" />
          <div className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>Abra o aplicativo autenticador e escaneie o QR Code.</li>
              <li>
                Sem câmera? Digite a chave: <code className="font-mono text-xs break-all text-slate-900">{enrollment.secret}</code>
              </li>
              <li>Informe o código de 6 dígitos que aparecer no aplicativo.</li>
            </ol>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9 ]/g, ""))}
              className="input max-w-xs text-center font-mono text-xl tracking-[0.4em]"
              placeholder="000000"
              aria-label="Código do aplicativo autenticador"
            />
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className="btn btn-primary">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Confirmar e ativar
              </button>
              <button type="button" onClick={cancel} className="btn btn-secondary">
                Cancelar
              </button>
            </div>
          </div>
        </form>
      ) : active ? (
        <ul className="space-y-2">
          {factors.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm">
              <span className="font-semibold text-slate-800">{f.friendly_name || "Aplicativo autenticador"}</span>
              <button type="button" onClick={() => disable(f.id)} disabled={busy} className="btn btn-secondary btn-sm">
                <ShieldOff className="h-4 w-4" /> Desativar
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <button type="button" onClick={start} disabled={busy} className="btn btn-primary">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Ativar verificação em duas etapas
        </button>
      )}
    </section>
  );
}
