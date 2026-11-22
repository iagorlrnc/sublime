import Link from "next/link";
import { ExternalLink, Plus, Search } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { devHref, getDevPrefix } from "@/lib/admin-path";
import { listCompanies } from "@/lib/dev-data";
import { tenantUrl } from "@/lib/tenant";
import { cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  trial: { label: "Teste", className: "bg-sky-100 text-sky-700 ring-sky-200" },
  active: { label: "Ativa", className: "bg-emerald-100 text-emerald-700 ring-emerald-200" },
  suspended: { label: "Suspensa", className: "bg-amber-100 text-amber-700 ring-amber-200" },
  canceled: { label: "Cancelada", className: "bg-slate-200 text-slate-600 ring-slate-300" },
};

type SearchParams = Promise<{ q?: string; status?: string }>;

export default async function DevCompaniesPage({ searchParams }: { searchParams: SearchParams }) {
  const prefix = await getDevPrefix();
  const { q = "", status = "" } = await searchParams;
  const all = await listCompanies();
  const term = q.trim().toLowerCase();
  const companies = all.filter(
    (c) =>
      (!status || c.status === status) &&
      (!term || c.name.toLowerCase().includes(term) || c.slug.includes(term)),
  );

  return (
    <div>
      <PageHeader
        title="Empresas"
        description={`${all.length} empresas na plataforma.`}
        actions={
          <Link href={devHref(prefix, "/empresas/nova")} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Nova empresa
          </Link>
        }
      />

      <form className="card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Buscar por nome ou subdomínio" className="input pl-10" />
        </div>
        <select name="status" defaultValue={status} className="input sm:w-48">
          <option value="">Todos os status</option>
          {Object.entries(STATUS_BADGE).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
            </option>
          ))}
        </select>
        <button className="btn btn-secondary">Filtrar</button>
      </form>

      {companies.length === 0 ? (
        <EmptyState icon={<Search className="h-8 w-8" />} title="Nenhuma empresa encontrada" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Plano</th>
                <th>Status</th>
                <th className="text-center">Produtos</th>
                <th className="text-center">Usuários</th>
                <th className="text-center">Orçamentos</th>
                <th>Cadastro</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => {
                const badge = STATUS_BADGE[c.status];
                const expired = c.status === "trial" && c.trial_ends_at && new Date(c.trial_ends_at).getTime() < Date.now();
                return (
                  <tr key={c.id}>
                    <td>
                      <Link href={devHref(prefix, `/empresas/${c.id}`)} className="font-bold text-slate-900 hover:text-brand-700">
                        {c.name}
                      </Link>
                      <p className="text-xs text-slate-500">{c.slug}</p>
                    </td>
                    <td className="text-sm">{c.plan?.name ?? "—"}</td>
                    <td>
                      <span className={cn("badge", badge?.className)}>{expired ? "Teste expirado" : badge?.label}</span>
                      {c.status === "trial" && c.trial_ends_at && !expired && (
                        <p className="mt-1 text-xs text-slate-500">até {formatDate(c.trial_ends_at)}</p>
                      )}
                    </td>
                    <td className="text-center">
                      {c.products}
                      {c.plan?.max_products ? <span className="text-xs text-slate-400">/{c.plan.max_products}</span> : null}
                    </td>
                    <td className="text-center">
                      {c.users}
                      {c.plan?.max_users ? <span className="text-xs text-slate-400">/{c.plan.max_users}</span> : null}
                    </td>
                    <td className="text-center">{c.quotes}</td>
                    <td className="text-sm whitespace-nowrap text-slate-500">{formatDate(c.created_at)}</td>
                    <td>
                      <a href={tenantUrl(c.slug)} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-brand-700" aria-label={`Abrir site de ${c.name}`}>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
