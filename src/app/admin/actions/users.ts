"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin, assertStaff, getCurrentCompany } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { validatePassword } from "@/lib/password";
import type { ActionResult, Role } from "@/lib/types";

const VALID_ROLES: Role[] = ["admin", "editor", "none"];

export async function createStaffUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  let session;
  try {
    session = await assertAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const service = createServiceClient();
  if (!service) {
    return { ok: false, error: "Configure SUPABASE_SERVICE_ROLE_KEY no servidor para criar usuários pelo painel." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "editor") as Role;

  if (!email || !email.includes("@")) return { ok: false, error: "Informe um e-mail válido." };
  const passwordError = validatePassword(password, email);
  if (passwordError) return { ok: false, error: passwordError };
  if (!VALID_ROLES.includes(role)) return { ok: false, error: "Papel inválido." };

  // Limite de usuários do plano
  const company = await getCurrentCompany();
  const max = company?.plan?.max_users ?? null;
  if (max !== null) {
    const { count } = await service.from("profiles").select("id", { count: "exact", head: true }).eq("company_id", session.companyId);
    if ((count ?? 0) >= max) {
      return { ok: false, error: `Seu plano permite até ${max} usuários. Faça upgrade para adicionar mais.` };
    }
  }

  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName || email.split("@")[0] },
  });

  if (error) {
    return { ok: false, error: /already/i.test(error.message) ? "Este e-mail já tem conta na plataforma." : error.message };
  }

  if (data.user) {
    const { error: profileError } = await service.from("profiles").upsert({
      id: data.user.id,
      email,
      full_name: fullName || email.split("@")[0],
      role,
      company_id: session.companyId,
    });
    if (profileError) return { ok: false, error: profileError.message };
  }

  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Usuário ${email} criado com sucesso!` };
}

/** Confere se o usuário pertence à mesma empresa do administrador. */
async function sameCompany(service: NonNullable<ReturnType<typeof createServiceClient>>, userId: string, companyId: string) {
  const { data } = await service.from("profiles").select("company_id").eq("id", userId).maybeSingle();
  return data?.company_id === companyId;
}

export async function updateUserRole(userId: string, role: Role): Promise<ActionResult> {
  let session;
  try {
    session = await assertAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  if (!VALID_ROLES.includes(role)) return { ok: false, error: "Papel inválido." };
  if (userId === session.userId && role !== "admin") {
    return { ok: false, error: "Você não pode remover sua própria permissão de administrador." };
  }

  // Papel só muda pelo servidor (o banco não deixa o usuário alterar papéis)
  const service = createServiceClient();
  if (!service) return { ok: false, error: "Configure SUPABASE_SERVICE_ROLE_KEY no servidor para alterar permissões." };
  if (!(await sameCompany(service, userId, session.companyId))) return { ok: false, error: "Usuário não encontrado." };

  const { error } = await service.from("profiles").update({ role }).eq("id", userId).eq("company_id", session.companyId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/usuarios");
  return { ok: true, message: "Permissão atualizada." };
}

export async function deleteStaffUser(userId: string): Promise<ActionResult> {
  let session;
  try {
    session = await assertAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  if (userId === session.userId) return { ok: false, error: "Você não pode excluir a própria conta." };

  const service = createServiceClient();
  if (!service) {
    return { ok: false, error: "Configure SUPABASE_SERVICE_ROLE_KEY para excluir usuários pelo painel." };
  }
  if (!(await sameCompany(service, userId, session.companyId))) return { ok: false, error: "Usuário não encontrado." };

  // Superadmins da plataforma não podem ser apagados por uma empresa: só são desvinculados
  const { data: target } = await service.from("profiles").select("platform_role").eq("id", userId).maybeSingle();
  if (target?.platform_role) {
    const { error } = await service.from("profiles").update({ company_id: null, role: "none" }).eq("id", userId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await service.auth.admin.deleteUser(userId);
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function updateOwnProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  let session;
  try {
    session = await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (fullName.length < 2) return { ok: false, error: "Informe seu nome." };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", session.userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/perfil");
  return { ok: true, message: "Perfil atualizado!" };
}

export async function updateOwnPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  let session;
  try {
    session = await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const passwordError = validatePassword(password, session.email);
  if (passwordError) return { ok: false, error: passwordError };
  if (password !== confirm) return { ok: false, error: "As senhas não conferem." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, error: error.message };

  return { ok: true, message: "Senha alterada com sucesso!" };
}
