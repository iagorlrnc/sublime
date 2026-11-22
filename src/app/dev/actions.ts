"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertSuperadmin } from "@/lib/auth";
import { createCompanyWithOwner } from "@/lib/companies";
import { devHref, getDevPrefix } from "@/lib/admin-path";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { slugError } from "@/lib/tenant";
import type { ActionResult, CompanyStatus, Role } from "@/lib/types";

/**
 * Ações do painel dev (controle da plataforma). Todas exigem superadmin e usam a chave
 * service_role, pois atravessam empresas — por isso nunca aceitam ids sem conferir.
 */

async function guard() {
  const session = await assertSuperadmin();
  const service = createServiceClient();
  if (!service) throw new Error("Configure SUPABASE_SERVICE_ROLE_KEY no servidor.");
  return { session, service };
}

const STATUSES: CompanyStatus[] = ["trial", "active", "suspended", "canceled"];
const ROLES: Role[] = ["admin", "editor", "none"];
const s = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);

/* ------------------------------------------------------------------ EMPRESAS */

export async function createCompanyAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const status = s(fd, "status") === "active" ? "active" : "trial";
  const res = await createCompanyWithOwner({
    companyName: s(fd, "name", 120),
    slug: s(fd, "slug", 40).toLowerCase(),
    planId: s(fd, "plan_id") || null,
    ownerName: s(fd, "owner_name", 120),
    ownerEmail: s(fd, "owner_email", 160),
    password: s(fd, "password", 72) || null,
    status,
    trialDays: Number(s(fd, "trial_days")) || undefined,
  });
  if (!res.ok) return res;
  revalidatePath("/dev", "layout");
  redirect(devHref(await getDevPrefix(), `/empresas/${res.companyId}`));
}

export async function updateCompanyAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const id = s(fd, "id", 40);
  const slug = s(fd, "slug", 40).toLowerCase();
  const status = s(fd, "status") as CompanyStatus;
  const name = s(fd, "name", 120);
  const trialEnds = s(fd, "trial_ends_at", 20);

  if (!id) return { ok: false, error: "Empresa inválida." };
  if (name.length < 2) return { ok: false, error: "Informe o nome." };
  const sErr = slugError(slug);
  if (sErr) return { ok: false, error: sErr };
  if (!STATUSES.includes(status)) return { ok: false, error: "Status inválido." };

  const { error } = await ctx.service
    .from("companies")
    .update({
      name,
      slug,
      status,
      plan_id: s(fd, "plan_id") || null,
      trial_ends_at: trialEnds ? new Date(`${trialEnds}T23:59:59-03:00`).toISOString() : null,
      notes: s(fd, "notes", 2000) || null,
    })
    .eq("id", id);
  if (error) return { ok: false, error: error.code === "23505" ? "Este subdomínio já está em uso." : error.message };

  revalidatePath("/dev", "layout");
  revalidatePath("/", "layout");
  return { ok: true, message: "Empresa atualizada." };
}

export async function deleteCompanyAction(id: string, confirmSlug: string): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const { data } = await ctx.service.from("companies").select("slug").eq("id", id).maybeSingle();
  if (!data) return { ok: false, error: "Empresa não encontrada." };
  if (data.slug !== confirmSlug.trim()) return { ok: false, error: "Digite o subdomínio exato para confirmar." };

  // Usuários da empresa ficam sem vínculo (não são apagados); o conteúdo é apagado em cascata
  await ctx.service.from("profiles").update({ company_id: null, role: "none" }).eq("company_id", id);
  const { error } = await ctx.service.from("companies").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dev", "layout");
  return { ok: true, message: "Empresa excluída." };
}

/* ------------------------------------------------------------------ PLANOS */

export async function savePlanAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const id = s(fd, "id", 40);
  const name = s(fd, "name", 60);
  const slug = s(fd, "slug", 40).toLowerCase();
  const price = Number(s(fd, "price_monthly").replace(",", "."));
  const limit = (k: string) => {
    const v = s(fd, k);
    if (!v) return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };
  const maxProducts = limit("max_products");
  const maxUsers = limit("max_users");
  const maxGalleryCategories = limit("max_gallery_categories");
  const maxGalleryPhotos = limit("max_gallery_photos");

  if (name.length < 2) return { ok: false, error: "Informe o nome do plano." };
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return { ok: false, error: "Identificador inválido (letras minúsculas, números e hífen)." };
  if (!Number.isFinite(price) || price < 0) return { ok: false, error: "Preço inválido." };
  if (Number.isNaN(maxProducts) || Number.isNaN(maxUsers) || maxUsers === 0) return { ok: false, error: "Limites inválidos." };
  if (Number.isNaN(maxGalleryCategories) || Number.isNaN(maxGalleryPhotos)) return { ok: false, error: "Limites da galeria inválidos." };
  const galeria = fd.get("galeria") === "on";

  const row = {
    name,
    slug,
    description: s(fd, "description", 300) || null,
    price_monthly: Math.round(price * 100) / 100,
    max_products: maxProducts,
    max_users: maxUsers,
    // Galeria desligada = limite 0 (o banco bloqueia novas categorias e fotos)
    max_gallery_categories: galeria ? maxGalleryCategories : 0,
    max_gallery_photos: galeria ? maxGalleryPhotos : 0,
    features: {
      provador_3d: fd.get("provador_3d") === "on",
      pix: fd.get("pix") === "on",
      analytics: fd.get("analytics") === "on",
      galeria,
    },
    highlighted: fd.get("highlighted") === "on",
    active: fd.get("active") === "on",
    sort_order: Math.round(Number(s(fd, "sort_order")) || 0),
  };

  const { error } = id
    ? await ctx.service.from("plans").update(row).eq("id", id)
    : await ctx.service.from("plans").insert(row);
  if (error) return { ok: false, error: error.code === "23505" ? "Já existe um plano com este identificador." : error.message };

  revalidatePath("/dev", "layout");
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Plano atualizado." : "Plano criado." };
}

export async function deletePlanAction(id: string): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const { count } = await ctx.service.from("companies").select("id", { count: "exact", head: true }).eq("plan_id", id);
  if ((count ?? 0) > 0) return { ok: false, error: `Há ${count} empresa(s) neste plano. Mude-as de plano ou desative o plano.` };
  const { error } = await ctx.service.from("plans").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dev", "layout");
  return { ok: true, message: "Plano excluído." };
}

/* ------------------------------------------------------------------ ACESSOS (usuários) */

export async function setSuperadminAction(userId: string, on: boolean): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!on && userId === ctx.session.userId) return { ok: false, error: "Você não pode remover o próprio acesso dev." };
  const { error } = await ctx.service.from("profiles").update({ platform_role: on ? "superadmin" : null }).eq("id", userId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dev/acessos");
  return { ok: true, message: on ? "Acesso dev concedido." : "Acesso dev removido." };
}

export async function setUserCompanyAction(userId: string, companyId: string | null, role: Role): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!ROLES.includes(role)) return { ok: false, error: "Papel inválido." };
  const { error } = await ctx.service
    .from("profiles")
    .update({ company_id: companyId || null, role: companyId ? role : "none" })
    .eq("id", userId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dev", "layout");
  return { ok: true, message: "Acesso atualizado." };
}

export async function setUserBlockedAction(userId: string, blocked: boolean): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (userId === ctx.session.userId) return { ok: false, error: "Você não pode bloquear a própria conta." };
  // ~100 anos = bloqueado até ser liberado
  const { error } = await ctx.service.auth.admin.updateUserById(userId, { ban_duration: blocked ? "876000h" : "none" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dev/acessos");
  return { ok: true, message: blocked ? "Usuário bloqueado." : "Usuário liberado." };
}

export async function deleteUserAction(userId: string): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await guard();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (userId === ctx.session.userId) return { ok: false, error: "Você não pode excluir a própria conta." };
  const { error } = await ctx.service.auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dev", "layout");
  return { ok: true, message: "Usuário excluído." };
}

export async function devSignOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(devHref(await getDevPrefix(), "/login"));
}
