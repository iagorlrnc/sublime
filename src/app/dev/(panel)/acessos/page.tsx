import { Search, ShieldCheck } from "lucide-react";
import { UserAccessControls } from "@/components/dev/DevForms";
import { PageHeader } from "@/components/admin/ui";
import { getSessionProfile } from "@/lib/auth";
import { listCompanies, listUsers } from "@/lib/dev-data";
import { cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; filtro?: string }>;

const ROLE_LABEL: Record<string, string> = { admin: "Administrador", editor: "Editor", none: "Sem acesso" };

export default async function DevAccessPage({ searchParams }: { searchParams: SearchParams }) {
  const { q = "", filtro = "" } = await searchParams;
  const [session, users, companies] = await Promise.all([getSessionProfile(), listUsers(), listCompanies()]);
  const term = q.trim().toLowerCase();
  const list = users.filter(
    (u) =>
      (!term || (u.email ?? "").toLowerCase().includes(term) || (u.full_name ?? "").toLowerCase().includes(term) || (u.company_name ?? "").toLowerCase().includes(term)) &&
      (filtro !== "dev" || u.platform_role) &&
      (filtro !== "sem-empresa" || !u.company_id) &&
      (filtro !== "bloqueados" || u.banned),
  );
  const companyOptions = companies.map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  return (
    <div>
      <PageHeader
        title="Acessos"
        description={`${users.length} usuários · ${users.filter((u) => u.platform_role).length} com acesso dev.`}
      />

      <form className="card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Buscar por nome, e-mail ou empresa" className="input pl-10" />
        </div>
        <select name="filtro" defaultValue={filtro} className="input sm:w-52">
          <option value="">Todos</option>
          <option value="dev">Com acesso dev</option>
          <option value="sem-empresa">Sem empresa</option>
          <option value="bloqueados">Bloqueados</option>
        </select>
        <button className="btn btn-secondary">Filtrar</button>
      </form>

      <div className="space-y-3">
        {list.map((u) => (
          <div key={u.id} className="card flex flex-col gap-4 p-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                {u.full_name ?? u.email}
                {u.platform_role && (
                  <span className="badge bg-amber-100 text-amber-800 ring-amber-200">
                    <ShieldCheck className="mr-1 h-3 w-3" /> Dev
                  </span>
                )}
                {u.banned && <span className="badge bg-red-100 text-red-700 ring-red-200">Bloqueado</span>}
                {u.mfa && <span className="badge bg-emerald-100 text-emerald-700 ring-emerald-200">2FA</span>}
              </p>
              <p className="truncate text-sm text-slate-500">{u.email}</p>
              <p className={cn("mt-1 text-xs", u.company_name ? "text-slate-600" : "text-slate-400")}>
                {u.company_name ? `${u.company_name} · ${ROLE_LABEL[u.role] ?? u.role}` : "Sem empresa"} · último acesso{" "}
                {u.last_sign_in_at ? formatDate(u.last_sign_in_at, true) : "nunca"}
              </p>
            </div>
            <UserAccessControls
              user={{ id: u.id, company_id: u.company_id ?? null, role: u.role, platform_role: u.platform_role ?? null, banned: u.banned }}
              companies={companyOptions}
              isSelf={u.id === session?.userId}
            />
          </div>
        ))}
        {!list.length && <p className="text-sm text-slate-500">Nenhum usuário encontrado.</p>}
      </div>
    </div>
  );
}
