import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCompany } from "@/lib/auth";
import { tenantUrl } from "@/lib/tenant";
import type { Category, Product, SizeChartTemplate } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function EditProductPage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const company = await getCurrentCompany();

  const [{ data: product }, { data: categories }, { data: templates }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("size_chart_templates").select("*").order("name"),
  ]);

  if (!product) notFound();

  const normalized: Product = {
    ...(product as unknown as Product),
    price: product.price === null || product.price === undefined ? null : Number(product.price),
    colors: Array.isArray(product.colors) ? product.colors : [],
    sizes: product.sizes ?? [],
    images: product.images ?? [],
    customization: product.customization ?? [],
    tags: product.tags ?? [],
    size_chart: product.size_chart ?? { columns: [], rows: [] },
  };

  return (
    <div>
      <PageHeader title={`Editar: ${normalized.name}`} description={`Visualizações: ${normalized.views ?? 0}`} />
      <ProductForm
        product={normalized}
        categories={(categories ?? []) as Category[]}
        templates={(templates ?? []) as SizeChartTemplate[]}
        siteUrl={company ? tenantUrl(company.slug) : undefined}
      />
    </div>
  );
}
