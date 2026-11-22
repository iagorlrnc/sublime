import { createPublicClient, createServiceClient } from "./supabase/server";
import { appUrl, slugError } from "./tenant";
import { validatePassword } from "./password";

/** Dias de teste grátis para empresas que se cadastram sozinhas. */
export const TRIAL_DAYS = 14;

export interface NewCompanyInput {
  companyName: string;
  slug: string;
  planId: string | null;
  ownerName: string;
  ownerEmail: string;
  /** senha do dono (obrigatória no cadastro público; opcional no painel dev, que pode só vincular um usuário existente) */
  password?: string | null;
  status?: "trial" | "active";
  trialDays?: number;
  /** cadastro público: o e-mail precisa ser confirmado (se a confirmação estiver ligada no Supabase) */
  selfService?: boolean;
}

export type NewCompanyResult =
  | { ok: true; companyId: string; userId: string; needsEmailConfirmation: boolean }
  | { ok: false; error: string };

/**
 * Cria a empresa, o usuário dono (papel admin) e o conteúdo inicial (configurações, tabelas de medidas, FAQ).
 * Usa a chave service_role: papel e empresa nunca são definidos pelo navegador.
 */
export async function createCompanyWithOwner(input: NewCompanyInput): Promise<NewCompanyResult> {
  const service = createServiceClient();
  if (!service) return { ok: false, error: "Configure SUPABASE_SERVICE_ROLE_KEY no servidor." };

  const companyName = input.companyName.trim().slice(0, 120);
  const slug = input.slug.trim().toLowerCase();
  const email = input.ownerEmail.trim().toLowerCase();
  const ownerName = input.ownerName.trim().slice(0, 120) || email.split("@")[0];

  if (companyName.length < 2) return { ok: false, error: "Informe o nome da empresa." };
  const sErr = slugError(slug);
  if (sErr) return { ok: false, error: sErr };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Informe um e-mail válido." };

  const { data: taken } = await service.from("companies").select("id").eq("slug", slug).maybeSingle();
  if (taken) return { ok: false, error: "Este endereço já está em uso. Escolha outro." };

  // 1) Usuário dono
  let userId: string | null = null;
  let createdUser = false;
  let needsEmailConfirmation = false;

  const { data: existing } = await service.from("profiles").select("id, company_id").eq("email", email).maybeSingle();
  if (existing) {
    if (input.selfService) return { ok: false, error: "Este e-mail já tem conta. Entre no painel ou use outro e-mail." };
    if (existing.company_id) return { ok: false, error: "Este usuário já pertence a outra empresa." };
    userId = existing.id;
  } else {
    const password = input.password ?? "";
    const pErr = validatePassword(password, email);
    if (pErr) return { ok: false, error: pErr };

    if (input.selfService) {
      // signUp respeita a configuração "Confirm email" do Supabase (envia o e-mail de confirmação)
      const { data, error } = await createPublicClient().auth.signUp({
        email,
        password,
        options: { data: { full_name: ownerName }, emailRedirectTo: appUrl("/auth/confirm") },
      });
      if (error) return { ok: false, error: /registered|already/i.test(error.message) ? "Este e-mail já tem conta." : error.message };
      if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
        return { ok: false, error: "Este e-mail já tem conta. Entre no painel ou use outro e-mail." };
      }
      userId = data.user.id;
      needsEmailConfirmation = !data.session;
    } else {
      const { data, error } = await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: ownerName },
      });
      if (error || !data.user) return { ok: false, error: error?.message ?? "Não foi possível criar o usuário." };
      userId = data.user.id;
    }
    createdUser = true;
  }

  // 2) Empresa
  const status = input.status ?? "trial";
  const trialDays = input.trialDays ?? TRIAL_DAYS;
  const { data: company, error: companyError } = await service
    .from("companies")
    .insert({
      name: companyName,
      slug,
      plan_id: input.planId,
      status,
      trial_ends_at: status === "trial" ? new Date(Date.now() + trialDays * 86_400_000).toISOString() : null,
      owner_id: userId,
    })
    .select("id")
    .single();

  if (companyError || !company) {
    if (createdUser && userId) await service.auth.admin.deleteUser(userId);
    return {
      ok: false,
      error: companyError?.code === "23505" ? "Este endereço já está em uso. Escolha outro." : companyError?.message ?? "Erro ao criar a empresa.",
    };
  }

  // 3) Conteúdo inicial + vínculo do dono como administrador
  const { error: setupError } = await service.rpc("setup_company", { p_company: company.id, p_store_name: companyName });
  const { error: profileError } = await service
    .from("profiles")
    .upsert({ id: userId, email, full_name: ownerName, role: "admin", company_id: company.id });

  if (setupError || profileError) {
    await service.from("companies").delete().eq("id", company.id);
    if (createdUser && userId) await service.auth.admin.deleteUser(userId);
    return { ok: false, error: (setupError ?? profileError)!.message };
  }

  return { ok: true, companyId: company.id, userId: userId!, needsEmailConfirmation };
}
