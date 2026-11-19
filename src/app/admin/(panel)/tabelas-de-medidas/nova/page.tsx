import { SizeTemplateForm } from "@/components/admin/SizeTemplateForm";
import { PageHeader } from "@/components/admin/ui";

export default function NewSizeTemplatePage() {
  return (
    <div>
      <PageHeader title="Novo modelo de medidas" description="Defina as colunas e medidas padrão para reutilizar nos produtos." />
      <SizeTemplateForm />
    </div>
  );
}
