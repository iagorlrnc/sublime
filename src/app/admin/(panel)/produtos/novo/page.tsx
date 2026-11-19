import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import type { Category, SizeChartTemplate } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const supabase = await createClient();
  const [{ data: categories }, { data: templates }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("size_chart_templates").select("*").order("name"),
  ]);

  return (
    <div>
      <PageHeader title="Novo produto" description="Preencha os detalhes, fotos, cores e tabela de medidas da peça." />
      <ProductForm
        categories={(categories ?? []) as Category[]}
        templates={(templates ?? []) as SizeChartTemplate[]}
      />
    </div>
  );
}
