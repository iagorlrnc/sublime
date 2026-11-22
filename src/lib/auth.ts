import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient, isSupabaseConfigured } from "./supabase/server";
import type { Profile } from "./types";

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

/** Garante usuário logado com papel admin/editor (para Server Components). */
export async function requireStaff() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  const role = session.profile?.role;
  const isStaff = role === "admin" || role === "editor";
  return { ...session, isStaff, isAdmin: role === "admin" };
}

/** Verificação para Server Actions — lança erro se não autorizado. */
export async function assertStaff() {
  const session = await getSessionProfile();
  const role = session?.profile?.role;
  if (!session || (role !== "admin" && role !== "editor")) {
    throw new Error("Não autorizado.");
  }
  return { ...session, isAdmin: role === "admin" };
}

export async function assertAdmin() {
  const session = await getSessionProfile();
  if (!session || session.profile?.role !== "admin") {
    throw new Error("Apenas administradores podem executar esta ação.");
  }
  return session;
}
