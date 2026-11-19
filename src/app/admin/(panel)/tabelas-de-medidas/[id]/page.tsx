import { notFound } from "next/navigation";
import { SizeTemplateForm } from "@/components/admin/SizeTemplateForm";
import { PageHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import type { SizeChartTemplate } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function EditSizeTemplatePage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("size_chart_templates").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();

  return (
    <div>
      <PageHeader title={`Editar: ${data.name}`} />
      <SizeTemplateForm template={data as SizeChartTemplate} />
    </div>
  );
}
