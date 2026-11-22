import { createServiceClient } from "./supabase/server";
import type { Company, Plan, Profile } from "./types";

/**
 * Consultas do painel dev. Atravessam todas as empresas, por isso usam a chave service_role
 * e só podem ser chamadas depois de conferir que o usuário é superadmin (layout do painel dev).
 */

export function devService() {
  const service = createServiceClient();
  if (!service) throw new Error("Configure SUPABASE_SERVICE_ROLE_KEY no servidor para usar o painel dev.");
  return service;
}

export interface CompanyRow extends Company {
  plan: Plan | null;
  products: number;
  users: number;
  quotes: number;
}

const toPlan = (p: Plan | null) => (p ? { ...p, price_monthly: Number(p.price_monthly) } : null);

export async function listPlans(): Promise<Plan[]> {
  const { data, error } = await devService().from("plans").select("*").order("sort_order").order("price_monthly");
  if (error) throw new Error(error.message);
  return (data as Plan[]).map((p) => toPlan(p)!);
}

/** Empresas com plano e contagens de uso. */
export async function listCompanies(): Promise<CompanyRow[]> {
  const service = devService();
  const [companies, products, profiles, quotes] = await Promise.all([
    service.from("companies").select("*, plan:plans(*)").order("created_at", { ascending: false }),
    service.from("products").select("company_id"),
    service.from("profiles").select("company_id"),
    service.from("quote_requests").select("company_id"),
  ]);
  if (companies.error) throw new Error(companies.error.message);
  const count = (rows: { company_id: string | null }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.company_id) m.set(r.company_id, (m.get(r.company_id) ?? 0) + 1);
    return m;
  };
  const p = count(products.data);
  const u = count(profiles.data);
  const q = count(quotes.data);
  return (companies.data as (Company & { plan: Plan | null })[]).map((c) => ({
    ...c,
    plan: toPlan(c.plan),
    products: p.get(c.id) ?? 0,
    users: u.get(c.id) ?? 0,
    quotes: q.get(c.id) ?? 0,
  }));
}

export async function getCompanyDetail(id: string) {
  const service = devService();
  const [company, members, products, quotes] = await Promise.all([
    service.from("companies").select("*, plan:plans(*)").eq("id", id).maybeSingle(),
    service.from("profiles").select("*").eq("company_id", id).order("created_at"),
    service.from("products").select("id", { count: "exact", head: true }).eq("company_id", id),
    service.from("quote_requests").select("id, status", { count: "exact" }).eq("company_id", id),
  ]);
  if (!company.data) return null;
  const c = company.data as Company & { plan: Plan | null };
  return {
    company: { ...c, plan: toPlan(c.plan) },
    members: (members.data ?? []) as Profile[],
    products: products.count ?? 0,
    quotes: quotes.count ?? 0,
    closedQuotes: (quotes.data ?? []).filter((r) => r.status === "fechado").length,
  };
}

export interface UserRow extends Profile {
  last_sign_in_at: string | null;
  banned: boolean;
  mfa: boolean;
  company_name: string | null;
}

/** Todos os usuários da plataforma (perfis + dados do Auth). */
export async function listUsers(): Promise<UserRow[]> {
  const service = devService();
  const [profiles, companies] = await Promise.all([
    service.from("profiles").select("*").order("created_at", { ascending: false }),
    service.from("companies").select("id, name"),
  ]);
  const names = new Map((companies.data ?? []).map((c) => [c.id as string, c.name as string]));

  const auth = new Map<string, { last_sign_in_at: string | null; banned: boolean; mfa: boolean }>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) break;
    for (const u of data.users) {
      auth.set(u.id, {
        last_sign_in_at: u.last_sign_in_at ?? null,
        banned: Boolean(u.banned_until && new Date(u.banned_until).getTime() > Date.now()),
        mfa: Boolean(u.factors?.some((f) => f.status === "verified")),
      });
    }
    if (data.users.length < 200) break;
  }

  return ((profiles.data ?? []) as Profile[]).map((p) => ({
    ...p,
    last_sign_in_at: auth.get(p.id)?.last_sign_in_at ?? null,
    banned: auth.get(p.id)?.banned ?? false,
    mfa: auth.get(p.id)?.mfa ?? false,
    company_name: p.company_id ? (names.get(p.company_id) ?? null) : null,
  }));
}
