"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin, assertStaff } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { validatePassword } from "@/lib/password";
import type { ActionResult, Role } from "@/lib/types";

const VALID_ROLES: Role[] = ["admin", "editor", "none"];

export async function createStaffUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const service = createServiceClient();
  if (!service) {
    return {
      ok: false,
      error: "Configure SUPABASE_SERVICE_ROLE_KEY no servidor para criar usuários diretamente pelo painel.",
    };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "editor") as Role;

  if (!email || !email.includes("@")) return { ok: false, error: "Informe um e-mail válido." };
  const passwordError = validatePassword(password, email);
  if (passwordError) return { ok: false, error: passwordError };
  if (!VALID_ROLES.includes(role)) return { ok: false, error: "Papel inválido." };

  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName || email.split("@")[0], role },
  });

  if (error) return { ok: false, error: error.message };

  if (data.user) {
    await service.from("profiles").upsert({
      id: data.user.id,
      email,
      full_name: fullName || email.split("@")[0],
      role,
    });
  }

  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Usuário ${email} criado com sucesso!` };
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

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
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

  const { error } = await service.auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: error.message };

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
