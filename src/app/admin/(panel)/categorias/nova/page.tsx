import { CategoryForm } from "@/components/admin/CategoryForm";
import { PageHeader } from "@/components/admin/ui";

export default function NewCategoryPage() {
  return (
    <div>
      <PageHeader title="Nova categoria" description="Crie uma linha de produtos para o catálogo." />
      <CategoryForm />
    </div>
  );
}
