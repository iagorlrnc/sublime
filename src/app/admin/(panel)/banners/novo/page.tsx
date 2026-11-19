import { BannerForm } from "@/components/admin/BannerForm";
import { PageHeader } from "@/components/admin/ui";

export default function NewBannerPage() {
  return (
    <div>
      <PageHeader title="Novo banner" description="Crie um slide para o topo da página inicial." />
      <BannerForm />
    </div>
  );
}
