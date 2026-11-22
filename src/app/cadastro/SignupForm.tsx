"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, MailCheck, XCircle } from "lucide-react";
import { checkSlugAction, signupAction, type SignupState } from "./actions";
import { TurnstileWidget } from "@/components/site/FormGuards";
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH } from "@/lib/password";
import type { Plan } from "@/lib/types";
import { cn, formatPrice } from "@/lib/utils";

const initial: SignupState = { status: "idle" };

function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function SignupForm({
  plans,
  defaultPlan,
  rootDomain,
  appLogin,
  tenantBase,
  trialDays,
}: {
  plans: Plan[];
  defaultPlan: string;
  rootDomain: string;
  appLogin: string;
  tenantBase: { protocol: string };
  trialDays: number;
}) {
  const [state, action, pending] = useActionState(signupAction, initial);
  const [plan, setPlan] = useState(defaultPlan);
  const [company, setCompany] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (state.status === "error") setCaptchaReset((n) => n + 1);
  }, [state]);

  // Confere o subdomínio enquanto digita (com pequena espera)
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!slug) {
      setSlugStatus(null);
      return;
    }
    timer.current = setTimeout(async () => setSlugStatus(await checkSlugAction(slug)), 400);
  }, [slug]);

  if (state.status === "success") {
    return (
      <div className="card p-8 text-center">
        {state.needsEmailConfirmation ? <MailCheck className="mx-auto h-12 w-12 text-brand-700" /> : <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />}
        <h2 className="mt-4 text-2xl font-black">Conta criada!</h2>
        {state.needsEmailConfirmation ? (
          <p className="mt-2 text-slate-600">
            Enviamos um link de confirmação para <strong>{state.email}</strong>. Confirme o e-mail para entrar no painel.
          </p>
        ) : (
          <p className="mt-2 text-slate-600">Seu teste de {trialDays} dias começou. Entre no painel para cadastrar seus produtos.</p>
        )}
        <p className="mt-4 text-sm text-slate-500">
          Seu site:{" "}
          <a href={`${tenantBase.protocol}://${state.slug}.${rootDomain}`} target="_blank" rel="noopener" className="font-semibold text-brand-700">
            {state.slug}.{rootDomain}
          </a>
        </p>
        <a href={appLogin} className="btn btn-primary btn-lg mt-6">
          Entrar no painel
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-5 p-6 sm:p-8">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <input type="hidden" name="plan" value={plan} />

      <fieldset>
        <legend className="label">Plano (grátis por {trialDays} dias)</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {plans.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => setPlan(p.slug)}
              className={cn(
                "rounded-xl p-3 text-left ring-1 transition",
                plan === p.slug ? "bg-brand-50 ring-2 ring-brand-600" : "ring-slate-200 hover:ring-brand-300",
              )}
              aria-pressed={plan === p.slug}
              aria-label={`Plano ${p.name}, ${formatPrice(p.price_monthly)} por mês após o teste`}
            >
              <p className="font-bold text-slate-900">{p.name}</p>
              <p className="text-xs text-slate-500">{formatPrice(p.price_monthly)}/mês depois do teste</p>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="su-company">Nome da empresa *</label>
          <input
            id="su-company"
            name="company"
            required
            value={company}
            onChange={(e) => {
              setCompany(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className="input"
            placeholder="Ex.: Malharia São José"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="su-slug">Endereço do site *</label>
          <div className="flex items-stretch overflow-hidden rounded-xl ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
            <input
              id="su-slug"
              name="slug"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
              }}
              maxLength={40}
              className="min-w-0 flex-1 border-0 px-3 py-2.5 text-sm focus:ring-0"
              placeholder="malharia-sao-jose"
            />
            <span className="flex items-center bg-slate-50 px-3 text-sm text-slate-500">.{rootDomain}</span>
          </div>
          {slugStatus && (
            <p className={cn("mt-1.5 flex items-center gap-1 text-xs font-semibold", slugStatus.ok ? "text-emerald-700" : "text-red-600")}>
              {slugStatus.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />} {slugStatus.message}
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="su-name">Seu nome *</label>
          <input id="su-name" name="name" required autoComplete="name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="su-email">E-mail *</label>
          <input id="su-email" name="email" type="email" required autoComplete="email" className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="su-pass">Senha *</label>
          <input
            id="su-pass"
            name="password"
            type="password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            autoComplete="new-password"
            className="input"
            placeholder={PASSWORD_HINT}
          />
        </div>
      </div>

      <label className="flex items-start gap-2.5 text-sm text-slate-600">
        <input name="consent" type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-700" />
        <span>Li e aceito os termos de uso e a política de privacidade da plataforma. *</span>
      </label>
      <TurnstileWidget resetKey={captchaReset} />

      {state.status === "error" && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{state.message}</p>
      )}

      <button type="submit" disabled={pending || slugStatus?.ok === false} className="btn btn-primary btn-lg w-full">
        {pending && <Loader2 className="h-5 w-5 animate-spin" />}
        {pending ? "Criando sua conta..." : `Começar ${trialDays} dias grátis`}
      </button>
      <p className="text-center text-sm text-slate-500">
        Já tem conta?{" "}
        <Link href={appLogin} className="font-semibold text-brand-700 hover:underline">
          Entrar no painel
        </Link>
      </p>
    </form>
  );
}
