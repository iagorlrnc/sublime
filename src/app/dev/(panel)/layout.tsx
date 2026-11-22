import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { DevShell } from "@/components/dev/DevShell";
import { devSignOut } from "@/app/dev/actions";
import { getSessionProfile } from "@/lib/auth";
import { devHref, getDevPrefix } from "@/lib/admin-path";
import { createServiceClient } from "@/lib/supabase/server";
import { PLATFORM_NAME, landingUrl } from "@/lib/tenant";

export const metadata: Metadata = {
  title: { default: "Painel dev", template: `%s | Painel dev ${PLATFORM_NAME}` },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DevLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionProfile();
  if (!session) redirect(devHref(await getDevPrefix(), "/login"));

  if (session.profile?.platform_role !== "superadmin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="card max-w-md p-8 text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-amber-500" />
          <h1 className="mt-4 text-xl font-extrabold">Acesso restrito</h1>
          <p className="mt-2 text-sm text-slate-500">
            A conta <strong>{session.email}</strong> não tem acesso ao painel dev da plataforma.
          </p>
          <form action={devSignOut} className="mt-6">
            <button className="btn btn-primary">Sair e entrar com outra conta</button>
          </form>
        </div>
      </div>
    );
  }

  if (!createServiceClient()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-xl font-extrabold">Falta configurar o servidor</h1>
          <p className="mt-2 text-sm text-slate-500">
            O painel dev precisa da variável <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> no servidor.
          </p>
        </div>
      </div>
    );
  }

  return (
    <DevShell
      user={{ name: session.profile?.full_name ?? session.email ?? "Dev", email: session.email ?? "" }}
      platformName={PLATFORM_NAME}
      landing={landingUrl("/")}
    >
      {children}
    </DevShell>
  );
}
