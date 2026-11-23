import { GalleryCategoriesManager } from "@/components/admin/GalleryManager";
import { PageHeader } from "@/components/admin/ui";
import { getAdminPrefix } from "@/lib/admin-path";
import { createClient } from "@/lib/supabase/server";
import type { GalleryCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const prefix = await getAdminPrefix();
  const supabase = await createClient();
  const [{ data: cats, error }, { data: photos }] = await Promise.all([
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
      {error && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
          Não foi possível carregar a galeria ({error.message}). Rode a migração{" "}
          <code>supabase/migrations/20261124_galeria_fotos.sql</code> no SQL Editor do Supabase.
        </p>
      )}
      <GalleryCategoriesManager items={(cats ?? []) as GalleryCategory[]} counts={counts} basePath={prefix} />
    </div>
  );
}
