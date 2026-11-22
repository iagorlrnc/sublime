import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { CompanyEditForm, DeleteCompanyButton } from "@/components/dev/DevForms";
import { PageHeader } from "@/components/admin/ui";
import { devHref, getDevPrefix } from "@/lib/admin-path";
import { getCompanyDetail, listPlans } from "@/lib/dev-data";
import { ROOT_DOMAIN, appUrl, tenantUrl } from "@/lib/tenant";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

const ROLE_LABEL: Record<string, string> = { admin: "Administrador", editor: "Editor", none: "Sem acesso" };

export default async function DevCompanyPage({ params }: { params: Params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const prefix = await getDevPrefix();
  const [detail, plans] = await Promise.all([getCompanyDetail(id), listPlans()]);
  if (!detail) notFound();
  const { company, members, products, quotes, closedQuotes } = detail;

  return (
    <div className="space-y-6">
      <Link href={devHref(prefix, "/empresas")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar às empresas
      </Link>
      <PageHeader
        title={company.name}
        description={`Cadastrada em ${formatDate(company.created_at)} · ${company.slug}.${ROOT_DOMAIN}`}
        actions={
          <a href={tenantUrl(company.slug)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            <ExternalLink className="h-4 w-4" /> Ver site
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Produtos", `${products}${company.plan?.max_products ? ` de ${company.plan.max_products}` : ""}`],
          ["Usuários", `${members.length}${company.plan?.max_users ? ` de ${company.plan.max_users}` : ""}`],
          ["Orçamentos", `${quotes} (${closedQuotes} fechados)`],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <p className="text-sm font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <CompanyEditForm company={company} plans={plans} rootDomain={ROOT_DOMAIN} />

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-extrabold">Equipe</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {members.map((m) => (
                <li key={m.id} className="py-2.5">
                  <p className="font-semibold text-slate-900">
                    {m.full_name ?? m.email}
                    {m.id === company.owner_id && <span className="ml-2 badge bg-brand-50 text-brand-700 ring-brand-200">Dono</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {m.email} · {ROLE_LABEL[m.role] ?? m.role}
                  </p>
                </li>
              ))}
              {!members.length && <li className="py-2.5 text-slate-500">Nenhum usuário vinculado.</li>}
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              Gerencie vínculos e permissões em{" "}
              <Link href={devHref(prefix, "/acessos")} className="font-semibold text-brand-700 hover:underline">
                Acessos
              </Link>
              . A empresa entra pelo painel em <span className="font-mono">{appUrl("/")}</span>.
            </p>
          </section>

          <section className="card space-y-3 border-red-200 p-5">
            <h2 className="font-extrabold text-red-700">Zona de perigo</h2>
            <p className="text-sm text-slate-600">
              Prefira suspender ou cancelar: o site sai do ar e os dados continuam guardados. Excluir apaga produtos, orçamentos e
              configurações da empresa.
            </p>
            <DeleteCompanyButton id={company.id} slug={company.slug} />
          </section>
        </div>
      </div>
    </div>
  );
}
