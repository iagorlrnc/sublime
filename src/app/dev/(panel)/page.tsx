import Link from "next/link";
import { AlertTriangle, Building2, CircleDollarSign, Clock, Users } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { devHref, getDevPrefix } from "@/lib/admin-path";
import { listCompanies, listPlans } from "@/lib/dev-data";
import { formatDate, formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DevDashboard() {
  const prefix = await getDevPrefix();
  const [companies, plans] = await Promise.all([listCompanies(), listPlans()]);

  const now = Date.now();
  const active = companies.filter((c) => c.status === "active");
  const trials = companies.filter((c) => c.status === "trial" && (!c.trial_ends_at || new Date(c.trial_ends_at).getTime() > now));
  const expired = companies.filter((c) => c.status === "trial" && c.trial_ends_at && new Date(c.trial_ends_at).getTime() <= now);
  const suspended = companies.filter((c) => c.status === "suspended" || c.status === "canceled");
  const mrr = active.reduce((sum, c) => sum + (c.plan?.price_monthly ?? 0), 0);
  const pipeline = trials.reduce((sum, c) => sum + (c.plan?.price_monthly ?? 0), 0);
  const endingSoon = trials
    .filter((c) => c.trial_ends_at && new Date(c.trial_ends_at).getTime() - now < 4 * 86_400_000)
    .sort((a, b) => (a.trial_ends_at ?? "").localeCompare(b.trial_ends_at ?? ""));

  const cards = [
    { label: "Receita mensal (ativas)", value: formatPrice(mrr) ?? "R$ 0,00", icon: CircleDollarSign, hint: `${active.length} empresas pagantes` },
    { label: "Em teste", value: String(trials.length), icon: Clock, hint: `${formatPrice(pipeline) ?? "R$ 0,00"}/mês se todas assinarem` },
    { label: "Empresas", value: String(companies.length), icon: Building2, hint: `${suspended.length} suspensas/canceladas` },
    { label: "Usuários vinculados", value: String(companies.reduce((s, c) => s + c.users, 0)), icon: Users, hint: `${companies.reduce((s, c) => s + c.quotes, 0)} orçamentos recebidos` },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Visão geral"
        description="Assinaturas, testes e uso da plataforma."
        actions={
          <Link href={devHref(prefix, "/empresas/nova")} className="btn btn-primary">
            Nova empresa
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, hint }) => (
          <div key={label} className="card p-5">
            <div className="flex items-center justify-between text-slate-500">
              <p className="text-sm font-semibold">{label}</p>
              <Icon className="h-5 w-5" />
            </div>
            <p className="mt-2 text-3xl font-black text-slate-900">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-extrabold">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Testes terminando ou expirados
          </h2>
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {[...expired, ...endingSoon].slice(0, 10).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={devHref(prefix, `/empresas/${c.id}`)} className="font-semibold text-slate-900 hover:text-brand-700">
                  {c.name}
                </Link>
                <span className={new Date(c.trial_ends_at!).getTime() <= now ? "text-red-600" : "text-amber-700"}>
                  {new Date(c.trial_ends_at!).getTime() <= now ? "expirou em " : "até "}
                  {formatDate(c.trial_ends_at!)}
                </span>
              </li>
            ))}
            {!expired.length && !endingSoon.length && <li className="py-2.5 text-slate-500">Nenhum teste vencendo nos próximos dias.</li>}
          </ul>
        </section>

        <section className="card p-5">
          <h2 className="font-extrabold">Empresas por plano</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {plans.map((p) => {
              const inPlan = companies.filter((c) => c.plan_id === p.id);
              const paying = inPlan.filter((c) => c.status === "active").length;
              const pct = companies.length ? Math.round((inPlan.length / companies.length) * 100) : 0;
              return (
                <li key={p.id}>
                  <p className="flex justify-between">
                    <span className="font-semibold text-slate-800">{p.name}</span>
                    <span className="text-slate-500">
                      {inPlan.length} ({paying} ativas)
                    </span>
                  </p>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="card overflow-hidden">
        <h2 className="p-5 pb-0 font-extrabold">Cadastros recentes</h2>
        <ul className="divide-y divide-slate-100 p-5 pt-3 text-sm">
          {companies.slice(0, 8).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <Link href={devHref(prefix, `/empresas/${c.id}`)} className="font-semibold text-slate-900 hover:text-brand-700">
                {c.name} <span className="font-normal text-slate-400">· {c.slug}</span>
              </Link>
              <span className="text-slate-500">
                {c.plan?.name ?? "Sem plano"} · {formatDate(c.created_at)}
              </span>
            </li>
          ))}
          {!companies.length && <li className="py-2.5 text-slate-500">Nenhuma empresa ainda.</li>}
        </ul>
      </section>
    </div>
  );
}
