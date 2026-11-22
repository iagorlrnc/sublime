import { PlanForm } from "@/components/dev/DevForms";
import { PageHeader } from "@/components/admin/ui";
import { listCompanies, listPlans } from "@/lib/dev-data";

export const dynamic = "force-dynamic";

export default async function DevPlansPage() {
  const [plans, companies] = await Promise.all([listPlans(), listCompanies()]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Planos"
        description="Preços, limites e recursos. Planos ativos aparecem na landing page e no cadastro."
      />
      {plans.map((p) => (
        <div key={p.id}>
          <p className="mb-2 text-xs font-semibold text-slate-500 uppercase">
            {p.name} · {companies.filter((c) => c.plan_id === p.id).length} empresas
          </p>
          <PlanForm plan={p} />
        </div>
      ))}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-500 uppercase">Novo plano</p>
        <PlanForm />
      </div>
    </div>
  );
}
