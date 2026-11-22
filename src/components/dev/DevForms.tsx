"use client";

import { useActionState, useState, useTransition } from "react";
import { Loader2, ShieldCheck, ShieldOff, Trash2, UserX, UserCheck } from "lucide-react";
import {
  createCompanyAction,
  deleteCompanyAction,
  deletePlanAction,
  savePlanAction,
  setSuperadminAction,
  setUserBlockedAction,
  setUserCompanyAction,
  deleteUserAction,
  updateCompanyAction,
} from "@/app/dev/actions";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import type { ActionResult, Company, Plan, Role } from "@/lib/types";

export const STATUS_OPTIONS = [
  { value: "trial", label: "Teste" },
  { value: "active", label: "Ativa" },
  { value: "suspended", label: "Suspensa" },
  { value: "canceled", label: "Cancelada" },
] as const;

function PlanSelect({ plans, defaultValue }: { plans: Plan[]; defaultValue?: string | null }) {
  return (
    <select name="plan_id" defaultValue={defaultValue ?? ""} className="input">
      <option value="">Sem plano</option>
      {plans.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} — R$ {p.price_monthly.toFixed(2).replace(".", ",")}/mês{p.active ? "" : " (inativo)"}
        </option>
      ))}
    </select>
  );
}

/* ------------------------------------------------------------------ EMPRESAS */

export function NewCompanyForm({ plans, rootDomain }: { plans: Plan[]; rootDomain: string }) {
  const [state, action] = useActionState<ActionResult | null, FormData>(createCompanyAction, null);
  return (
    <form action={action} className="card max-w-3xl space-y-5 p-6">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-name">Nome da empresa *</label>
          <input id="c-name" name="name" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="c-slug">Subdomínio *</label>
          <div className="flex items-center gap-1">
            <input id="c-slug" name="slug" required pattern="[a-z0-9-]{2,40}" className="input" placeholder="minha-empresa" />
            <span className="shrink-0 text-sm text-slate-500">.{rootDomain}</span>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="c-plan">Plano</label>
          <PlanSelect plans={plans} defaultValue={plans.find((p) => p.highlighted)?.id ?? plans[0]?.id} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="c-status">Status</label>
            <select id="c-status" name="status" defaultValue="trial" className="input">
              <option value="trial">Teste</option>
              <option value="active">Ativa</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="c-days">Dias de teste</label>
            <input id="c-days" name="trial_days" type="number" min={1} max={365} defaultValue={14} className="input" />
          </div>
        </div>
      </div>
      <div className="border-t border-slate-100 pt-5">
        <p className="mb-3 text-sm font-bold text-slate-900">Administrador da empresa</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="c-owner">Nome</label>
            <input id="c-owner" name="owner_name" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="c-email">E-mail *</label>
            <input id="c-email" name="owner_email" type="email" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="c-pass">Senha inicial</label>
            <input id="c-pass" name="password" type="password" autoComplete="new-password" className="input" placeholder="mín. 10, letras e números" />
          </div>
        </div>
        <p className="hint mt-2">Se o e-mail já tiver conta (sem empresa), ele é só vinculado como administrador e a senha é ignorada.</p>
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingText="Criando...">Criar empresa</SubmitButton>
      </div>
    </form>
  );
}

export function CompanyEditForm({ company, plans, rootDomain }: { company: Company; plans: Plan[]; rootDomain: string }) {
  const [state, action] = useActionState<ActionResult | null, FormData>(updateCompanyAction, null);
  return (
    <form action={action} className="card space-y-4 p-6">
      <input type="hidden" name="id" value={company.id} />
      <h2 className="text-lg font-extrabold">Dados e assinatura</h2>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="e-name">Nome</label>
          <input id="e-name" name="name" required defaultValue={company.name} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="e-slug">Subdomínio</label>
          <div className="flex items-center gap-1">
            <input id="e-slug" name="slug" required defaultValue={company.slug} className="input" />
            <span className="shrink-0 text-sm text-slate-500">.{rootDomain}</span>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="e-plan">Plano</label>
          <PlanSelect plans={plans} defaultValue={company.plan_id} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="e-status">Status</label>
            <select id="e-status" name="status" defaultValue={company.status} className="input">
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="e-trial">Teste até</label>
            <input id="e-trial" name="trial_ends_at" type="date" defaultValue={company.trial_ends_at?.slice(0, 10) ?? ""} className="input" />
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="e-notes">Anotações internas</label>
          <textarea id="e-notes" name="notes" rows={3} defaultValue={company.notes ?? ""} className="input" placeholder="Ex.: pagamento via PIX todo dia 10" />
        </div>
      </div>
      <div className="flex justify-end">
        <SubmitButton>Salvar</SubmitButton>
      </div>
    </form>
  );
}

export function DeleteCompanyButton({ id, slug }: { id: string; slug: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const typed = window.prompt(`Excluir a empresa e TODO o conteúdo dela (produtos, orçamentos, site)?\nDigite "${slug}" para confirmar:`);
          if (typed === null) return;
          start(async () => {
            const res = await deleteCompanyAction(id, typed);
            if (!res.ok) setError(res.error);
            else window.location.href = window.location.pathname.replace(/\/empresas\/.*$/, "/empresas");
          });
        }}
        className="btn bg-red-600 text-white hover:bg-red-700"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Excluir empresa
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ PLANOS */

export function PlanForm({ plan }: { plan?: Plan }) {
  const [state, action] = useActionState<ActionResult | null, FormData>(savePlanAction, null);
  const [pending, start] = useTransition();
  const [delError, setDelError] = useState<string | null>(null);
  const f = plan?.features ?? { provador_3d: true, pix: true, analytics: true, galeria: true };
  return (
    <form action={action} className="card space-y-4 p-5">
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label">Nome</label>
          <input name="name" required defaultValue={plan?.name} className="input" />
        </div>
        <div>
          <label className="label">Identificador</label>
          <input name="slug" required defaultValue={plan?.slug} pattern="[a-z0-9-]{2,40}" className="input" />
        </div>
        <div>
          <label className="label">Preço/mês (R$)</label>
          <input name="price_monthly" required inputMode="decimal" defaultValue={plan ? plan.price_monthly.toFixed(2).replace(".", ",") : ""} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Descrição</label>
          <input name="description" defaultValue={plan?.description ?? ""} className="input" />
        </div>
        <div>
          <label className="label">Máx. produtos</label>
          <input name="max_products" type="number" min={0} defaultValue={plan?.max_products ?? ""} placeholder="ilimitado" className="input" />
        </div>
        <div>
          <label className="label">Máx. usuários</label>
          <input name="max_users" type="number" min={1} defaultValue={plan?.max_users ?? ""} placeholder="ilimitado" className="input" />
        </div>
        <div>
          <label className="label">Galeria: máx. categorias</label>
          <input name="max_gallery_categories" type="number" min={0} defaultValue={plan?.max_gallery_categories ?? ""} placeholder="ilimitado" className="input" />
        </div>
        <div>
          <label className="label">Galeria: máx. fotos</label>
          <input name="max_gallery_photos" type="number" min={0} defaultValue={plan?.max_gallery_photos ?? ""} placeholder="ilimitado" className="input" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700">
        {[
          ["provador_3d", "Provador 3D", f.provador_3d !== false],
          ["pix", "PIX nos orçamentos", f.pix !== false],
          ["analytics", "Analytics/Pixel", f.analytics !== false],
          ["galeria", "Galeria de fotos", f.galeria !== false && plan?.max_gallery_photos !== 0],
          ["highlighted", "Destaque na landing", plan?.highlighted ?? false],
          ["active", "Ativo (aparece no cadastro)", plan?.active ?? true],
        ].map(([name, label, checked]) => (
          <label key={name as string} className="flex items-center gap-2">
            <input type="checkbox" name={name as string} defaultChecked={checked as boolean} className="h-4 w-4 rounded accent-brand-700" />
            {label as string}
          </label>
        ))}
        <label className="flex items-center gap-2">
          Ordem
          <input name="sort_order" type="number" defaultValue={plan?.sort_order ?? 0} className="input w-20 py-1.5" />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {delError && <p className="mr-auto text-sm text-red-600">{delError}</p>}
        {plan && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Excluir o plano ${plan.name}?`)) return;
              start(async () => {
                const res = await deletePlanAction(plan.id);
                setDelError(res.ok ? null : res.error);
              });
            }}
            className="btn btn-secondary text-red-600"
          >
            <Trash2 className="h-4 w-4" /> Excluir
          </button>
        )}
        <SubmitButton>{plan ? "Salvar plano" : "Criar plano"}</SubmitButton>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ ACESSOS */

export function UserAccessControls({
  user,
  companies,
  isSelf,
}: {
  user: { id: string; company_id: string | null; role: Role; platform_role: string | null; banned: boolean };
  companies: { id: string; name: string }[];
  isSelf: boolean;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [companyId, setCompanyId] = useState(user.company_id ?? "");
  const [role, setRole] = useState<Role>(user.role);

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const res = await fn();
      setMsg({ ok: res.ok, text: res.ok ? (res.message ?? "Feito.") : res.error });
    });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="input w-48 py-1.5 text-sm" aria-label="Empresa">
          <option value="">Sem empresa</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={!companyId} className="input w-32 py-1.5 text-sm" aria-label="Papel">
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
          <option value="none">Sem acesso</option>
        </select>
        <button
          type="button"
          disabled={pending || (companyId === (user.company_id ?? "") && role === user.role)}
          onClick={() => run(() => setUserCompanyAction(user.id, companyId || null, role))}
          className="btn btn-secondary btn-sm"
        >
          Aplicar
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || (isSelf && Boolean(user.platform_role))}
          onClick={() => run(() => setSuperadminAction(user.id, !user.platform_role))}
          className="btn btn-secondary btn-sm"
        >
          {user.platform_role ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          {user.platform_role ? "Remover acesso dev" : "Dar acesso dev"}
        </button>
        {!isSelf && (
          <>
            <button type="button" disabled={pending} onClick={() => run(() => setUserBlockedAction(user.id, !user.banned))} className="btn btn-secondary btn-sm">
              {user.banned ? <UserCheck className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
              {user.banned ? "Desbloquear" : "Bloquear"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (window.confirm("Excluir este usuário? Esta ação não pode ser desfeita.")) run(() => deleteUserAction(user.id));
              }}
              className="btn btn-secondary btn-sm text-red-600"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </button>
          </>
        )}
        {pending && <Loader2 className="h-4 w-4 animate-spin self-center text-slate-400" />}
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}
