import type { Metadata } from "next";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireStaff } from "@/lib/auth";
import { signOut } from "@/app/admin/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { PLATFORM_NAME, devUrl, landingUrl, tenantUrl } from "@/lib/tenant";

export const metadata: Metadata = {
  title: { default: "Painel", template: `%s | Painel ${PLATFORM_NAME}` },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUS_MESSAGE: Record<string, string> = {
  suspended: "A assinatura da sua empresa está suspensa: o site está fora do ar. Fale com o suporte para reativar.",
  canceled: "A assinatura da sua empresa foi cancelada: o site está fora do ar. Fale com o suporte para reativar.",
  trial: "O período de teste terminou: o site está fora do ar. Fale com o suporte para assinar um plano.",
};

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();

  if (!session.isStaff || !session.company) {
    const isSuperadmin = session.profile?.platform_role === "superadmin";
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="card max-w-lg p-8 text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-amber-500" />
          <h1 className="mt-4 text-xl font-extrabold">
            {session.profileError ? "Erro de permissão no banco de dados" : "Acesso não autorizado"}
          </h1>
          {session.profileError ? (
            <div className="mt-3 space-y-2 text-sm text-slate-600">
              <p>
                Não foi possível ler seu perfil. Aplique as migrações de <code className="font-mono">supabase/migrations</code> no SQL
                Editor do Supabase.
              </p>
              <p className="rounded-xl bg-amber-50 px-3 py-2 font-mono text-xs text-amber-900 ring-1 ring-amber-200">{session.profileError}</p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              {session.profile?.company_id
                ? <>Sua conta (<strong>{session.email}</strong>) não tem permissão no painel desta empresa. Peça a um administrador para liberar seu acesso.</>
                : <>Sua conta (<strong>{session.email}</strong>) ainda não está vinculada a nenhuma empresa.</>}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {isSuperadmin && (
              <a href={devUrl("/")} className="btn btn-primary">
                Ir para o painel dev
              </a>
            )}
            {!session.profile?.company_id && !isSuperadmin && (
              <a href={landingUrl("/cadastro")} className="btn btn-primary">
                Cadastrar minha empresa
              </a>
            )}
            <form action={signOut}>
              <button className="btn btn-secondary">Sair e entrar com outra conta</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const company = session.company;
  const supabase = await createClient();
  const { count: newQuotes } = await supabase
    .from("quote_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "novo");

  const trialNotice =
    company.isLive && company.status === "trial" && company.trialDaysLeft !== null
      ? `Período de teste: ${company.trialDaysLeft} ${company.trialDaysLeft === 1 ? "dia restante" : "dias restantes"} no plano ${company.plan?.name ?? ""}.`
      : null;

  return (
    <AdminShell
      user={{
        name: session.profile?.full_name ?? session.email ?? "Usuário",
        email: session.email ?? "",
        role: session.profile?.role ?? "editor",
      }}
      company={{ name: company.name, planName: company.plan?.name ?? null }}
      newQuotes={newQuotes ?? 0}
      siteUrl={tenantUrl(company.slug)}
    >
      {!company.isLive && (
        <div className="mb-6 flex gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <p>{STATUS_MESSAGE[company.status] ?? STATUS_MESSAGE.suspended}</p>
        </div>
      )}
      {trialNotice && (
        <div className="mb-6 rounded-2xl bg-sky-50 p-4 text-sm text-sky-900 ring-1 ring-sky-200">{trialNotice}</div>
      )}
      {children}
    </AdminShell>
  );
}
