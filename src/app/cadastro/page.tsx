import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { PlatformLogo } from "@/components/Logo";
import { SignupForm } from "./SignupForm";
import { TRIAL_DAYS } from "@/lib/companies";
import { getPublicPlans } from "@/lib/data";
import { PLATFORM_NAME, ROOT_DOMAIN, appUrl, protocolFor } from "@/lib/tenant";

export const metadata: Metadata = {
  title: "Criar conta",
  description: `Crie o site da sua confecção no ${PLATFORM_NAME}: ${TRIAL_DAYS} dias grátis, sem cartão.`,
};

type SearchParams = Promise<{ plano?: string }>;

export default async function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  const { plano } = await searchParams;
  const plans = await getPublicPlans();
  const defaultPlan = plans.find((p) => p.slug === plano)?.slug ?? plans.find((p) => p.highlighted)?.slug ?? plans[0]?.slug ?? "";

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-100 bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" aria-label={PLATFORM_NAME}>
            <PlatformLogo />
          </Link>
          <a href={appUrl("/login")} className="text-sm font-semibold text-slate-600 hover:text-brand-700">
            Entrar
          </a>
        </div>
      </header>
      <main className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_1.2fr] lg:py-16">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Crie o site da sua confecção</h1>
          <p className="mt-3 text-lg text-slate-500">
            {TRIAL_DAYS} dias grátis com todos os recursos do plano escolhido. Sem cartão de crédito.
          </p>
          <ul className="mt-8 space-y-3 text-slate-700">
            {[
              "Site no ar na hora, no seu endereço próprio",
              "Tabelas de medidas e conteúdo inicial já prontos",
              "Orçamentos em PDF com cobrança do sinal via PIX",
              "Cancele quando quiser, sem multa",
            ].map((t) => (
              <li key={t} className="flex gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <SignupForm
          plans={plans}
          defaultPlan={defaultPlan}
          rootDomain={ROOT_DOMAIN}
          appLogin={appUrl("/login")}
          tenantBase={{ protocol: protocolFor() }}
          trialDays={TRIAL_DAYS}
        />
      </main>
    </div>
  );
}
