"use server";

import { checkPublicSubmission } from "@/lib/antispam";
import { createCompanyWithOwner } from "@/lib/companies";
import { getPublicPlans, isSlugAvailable } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { slugError } from "@/lib/tenant";

export type SignupState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; slug: string; email: string; needsEmailConfirmation: boolean };

/** Disponibilidade do subdomínio enquanto a pessoa digita. */
export async function checkSlugAction(slug: string): Promise<{ ok: boolean; message: string }> {
  const clean = slug.trim().toLowerCase();
  const err = slugError(clean);
  if (err) return { ok: false, message: err };
  try {
    return (await isSlugAvailable(clean)) ? { ok: true, message: "Disponível!" } : { ok: false, message: "Já está em uso." };
  } catch {
    return { ok: false, message: "Não foi possível verificar agora." };
  }
}

/** Cadastro self-service: cria empresa + administrador com período de teste. */
export async function signupAction(_prev: SignupState, fd: FormData): Promise<SignupState> {
  if (String(fd.get("website") ?? "")) return { status: "error", message: "Não foi possível concluir." }; // honeypot
  if (!isSupabaseConfigured()) return { status: "error", message: "Cadastro indisponível no modo demonstração (configure o Supabase)." };
  if (fd.get("consent") !== "on") return { status: "error", message: "Para continuar, aceite os termos e a política de privacidade." };

  const spam = await checkPublicSubmission(String(fd.get("cf-turnstile-response") ?? "") || null);
  if (!spam.ok) return { status: "error", message: spam.error };

  const plans = await getPublicPlans();
  const planSlug = String(fd.get("plan") ?? "");
  const plan = plans.find((p) => p.slug === planSlug) ?? plans.find((p) => p.highlighted) ?? plans[0];

  const slug = String(fd.get("slug") ?? "").trim().toLowerCase();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const res = await createCompanyWithOwner({
    companyName: String(fd.get("company") ?? ""),
    slug,
    planId: plan?.id ?? null,
    ownerName: String(fd.get("name") ?? ""),
    ownerEmail: email,
    password: String(fd.get("password") ?? ""),
    status: "trial",
    selfService: true,
  });
  if (!res.ok) return { status: "error", message: res.error };
  return { status: "success", slug, email, needsEmailConfirmation: res.needsEmailConfirmation };
}
