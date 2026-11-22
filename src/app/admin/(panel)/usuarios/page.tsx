import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import { UsersManager } from "@/components/admin/UsersManager";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { requireStaff } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const session = await requireStaff();
  if (!session.isAdmin || !session.company) redirect(adminHref(await getAdminPrefix(), "/"));

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("company_id", session.company.id)
    .order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader
        title="Usuários e permissões"
        description="Gerencie quem pode acessar o painel administrativo e seus níveis de permissão."
      />
      <UsersManager
        profiles={(data ?? []) as Profile[]}
        currentUserId={session.userId}
        hasServiceKey={Boolean(createServiceClient())}
      />
    </div>
  );
}
