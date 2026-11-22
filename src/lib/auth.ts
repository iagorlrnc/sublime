import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient, isSupabaseConfigured } from "./supabase/server";
import type { Company, Plan, Profile, Settings } from "./types";

export const getSessionProfile = cache(
  async (): Promise<{
    userId: string;
    email: string | null;
    profile: Profile | null;
    profileError: string | null;
  } | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    // 2FA ativo e ainda não confirmado nesta sessão (aal1): trata como não autenticado
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") return null;
    const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) console.error("getSessionProfile error:", error);
    return {
      userId: user.id,
      email: user.email ?? null,
      profile: (profile as Profile) ?? null,
      profileError: error ? `${error.code ?? ""} ${error.message}`.trim() : null,
    };
  },
);

export interface CompanyContext extends Company {
  plan: Plan | null;
  /** site no ar: ativa ou em período de teste vigente */
  isLive: boolean;
  trialDaysLeft: number | null;
}

/** Empresa do usuário logado (com o plano). Null se o usuário não pertence a nenhuma empresa. */
export const getCurrentCompany = cache(async (): Promise<CompanyContext | null> => {
  const session = await getSessionProfile();
  const companyId = session?.profile?.company_id;
  if (!companyId) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("companies").select("*, plan:plans(*)").eq("id", companyId).maybeSingle();
  if (error || !data) {
    if (error) console.error("getCurrentCompany", error);
    return null;
  }
  const company = data as Company & { plan: Plan | null };
  const trialEnd = company.trial_ends_at ? new Date(company.trial_ends_at).getTime() : null;
  const trialDaysLeft = company.status === "trial" && trialEnd ? Math.ceil((trialEnd - Date.now()) / 86_400_000) : null;
  const isLive = company.status === "active" || (company.status === "trial" && (trialEnd === null || trialEnd > Date.now()));
  return {
    ...company,
    plan: company.plan ? { ...company.plan, price_monthly: Number(company.plan.price_monthly) } : null,
    isLive,
    trialDaysLeft,
  };
});

/** Configurações do site da empresa do usuário logado. */
export const getCurrentSettings = cache(async (): Promise<Settings | null> => {
  const company = await getCurrentCompany();
  if (!company) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("*").eq("company_id", company.id).maybeSingle();
  return (data as Settings) ?? null;
});

/** Garante usuário logado com papel admin/editor numa empresa (para Server Components). */
export async function requireStaff() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  const role = session.profile?.role;
  const company = await getCurrentCompany();
  const isStaff = Boolean(company) && (role === "admin" || role === "editor");
  return { ...session, company, isStaff, isAdmin: isStaff && role === "admin" };
}

/** Verificação para Server Actions — lança erro se não autorizado. */
export async function assertStaff() {
  const session = await getSessionProfile();
  const role = session?.profile?.role;
  const companyId = session?.profile?.company_id;
  if (!session || !companyId || (role !== "admin" && role !== "editor")) {
    throw new Error("Não autorizado.");
  }
  return { ...session, companyId, isAdmin: role === "admin" };
}

export async function assertAdmin() {
  const session = await getSessionProfile();
  const companyId = session?.profile?.company_id;
  if (!session || !companyId || session.profile?.role !== "admin") {
    throw new Error("Apenas administradores podem executar esta ação.");
  }
  return { ...session, companyId };
}

/** Painel dev: só superadmins da plataforma. */
export async function assertSuperadmin() {
  const session = await getSessionProfile();
  if (!session || session.profile?.platform_role !== "superadmin") {
    throw new Error("Acesso restrito à equipe da plataforma.");
  }
  return session;
}
