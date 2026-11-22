import { NewCompanyForm } from "@/components/dev/DevForms";
import { PageHeader } from "@/components/admin/ui";
import { listPlans } from "@/lib/dev-data";
import { ROOT_DOMAIN } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function NewCompanyPage() {
  const plans = await listPlans();
  return (
    <div>
      <PageHeader title="Nova empresa" description="Cria a empresa, o site com conteúdo inicial e o administrador." />
      <NewCompanyForm plans={plans} rootDomain={ROOT_DOMAIN} />
    </div>
  );
}
