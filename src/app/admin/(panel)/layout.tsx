import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireStaff } from "@/lib/auth";
import { signOut } from "@/app/admin/actions/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { default: "Painel", template: "%s | Painel 63 Uniformes" },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();

  if (!session.isStaff) {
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
                Não foi possível ler seu perfil em <code className="font-mono">public.profiles</code>. Execute o arquivo{" "}
                <code className="font-mono">supabase/schema.sql</code> atualizado no SQL Editor do Supabase para aplicar os{" "}
                <code className="font-mono">GRANT</code>s de acesso.
              </p>
              <p className="rounded-xl bg-amber-50 px-3 py-2 font-mono text-xs text-amber-900 ring-1 ring-amber-200">
                {session.profileError}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              Sua conta (<strong>{session.email}</strong>) não possui permissão para acessar o painel. Peça a um administrador para liberar seu acesso.
            </p>
          )}
          <form action={signOut} className="mt-6">
            <button className="btn btn-primary">Sair e entrar com outra conta</button>
          </form>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { count: newQuotes } = await supabase
    .from("quote_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "novo");

  return (
    <AdminShell
      user={{
        name: session.profile?.full_name ?? session.email ?? "Usuário",
        email: session.email ?? "",
        role: session.profile?.role ?? "editor",
      }}
      newQuotes={newQuotes ?? 0}
      siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? "/"}
    >
      {children}
    </AdminShell>
  );
}
