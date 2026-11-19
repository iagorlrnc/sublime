import { notFound } from "next/navigation";
import { BannerForm } from "@/components/admin/BannerForm";
import { PageHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";
import type { Banner } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function EditBannerPage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("banners").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();

  return (
    <div>
      <PageHeader title={`Editar banner: ${data.title}`} />
      <BannerForm banner={data as Banner} />
    </div>
  );
}
