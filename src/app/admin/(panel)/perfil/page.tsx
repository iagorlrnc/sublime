import { MfaSettings } from "@/components/admin/MfaSettings";
import { ProfileForms } from "@/components/admin/ProfileForms";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireStaff();

  return (
    <div className="space-y-6">
      <PageHeader title="Meu perfil" description="Atualize seu nome de exibição, sua senha e a verificação em duas etapas." />
      <ProfileForms
        fullName={session.profile?.full_name ?? ""}
        email={session.email ?? ""}
        role={session.profile?.role ?? "editor"}
      />
      <MfaSettings />
    </div>
  );
}
