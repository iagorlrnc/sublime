import { ProfileForms } from "@/components/admin/ProfileForms";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireStaff();

  return (
    <div>
      <PageHeader title="Meu perfil" description="Atualize seu nome de exibição e sua senha de acesso." />
      <ProfileForms
        fullName={session.profile?.full_name ?? ""}
        email={session.email ?? ""}
        role={session.profile?.role ?? "editor"}
      />
    </div>
  );
}
