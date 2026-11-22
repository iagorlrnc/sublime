import { Lock } from "lucide-react";
import { GalleryCategoriesManager, GalleryUsageBar } from "@/components/admin/GalleryManager";
import { PageHeader } from "@/components/admin/ui";
import { getAdminPrefix } from "@/lib/admin-path";
import { getGalleryUsage } from "@/lib/gallery-usage";
import { createClient } from "@/lib/supabase/server";
import type { GalleryCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const prefix = await getAdminPrefix();
  const { enabled, planName, usage } = await getGalleryUsage();

  if (!enabled) {
    return (
      <div>
        <PageHeader title="Galeria de fotos" description="Mostre no site os trabalhos que sua empresa já entregou." />
        <div className="card flex max-w-xl items-start gap-3 p-6 text-sm text-slate-600">
          <Lock className="h-5 w-5 shrink-0 text-slate-400" />
          <p>A galeria de fotos não está disponível no plano {planName ?? "atual"}. Fale com o suporte para fazer upgrade.</p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: cats }, { data: photos }] = await Promise.all([
    supabase.from("gallery_categories").select("*").order("sort_order").order("name"),
    supabase.from("gallery_photos").select("category_id"),
  ]);
  const counts: Record<string, number> = {};
  for (const p of photos ?? []) counts[p.category_id as string] = (counts[p.category_id as string] ?? 0) + 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Galeria de fotos"
        description="Organize fotos dos trabalhos entregues em categorias. Elas aparecem na página Galeria do site."
      />
      <GalleryUsageBar usage={usage} />
      <GalleryCategoriesManager items={(cats ?? []) as GalleryCategory[]} counts={counts} usage={usage} basePath={prefix} />
    </div>
  );
}
