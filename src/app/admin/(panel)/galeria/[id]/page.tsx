import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GalleryPhotosManager, GalleryUsageBar } from "@/components/admin/GalleryManager";
import { PageHeader } from "@/components/admin/ui";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { getGalleryUsage } from "@/lib/gallery-usage";
import { createClient } from "@/lib/supabase/server";
import type { GalleryCategory, GalleryPhoto } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function GalleryCategoryPage({ params }: { params: Params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const prefix = await getAdminPrefix();
  const { enabled, usage } = await getGalleryUsage();
  if (!enabled) redirect(adminHref(prefix, "/galeria"));

  const supabase = await createClient();
  const [{ data: category }, { data: photos }, { data: categories }] = await Promise.all([
    supabase.from("gallery_categories").select("*").eq("id", id).maybeSingle(),
    supabase.from("gallery_photos").select("*").eq("category_id", id).order("sort_order").order("created_at"),
    supabase.from("gallery_categories").select("*").order("sort_order").order("name"),
  ]);
  if (!category) notFound();

  return (
    <div className="space-y-6">
      <Link href={adminHref(prefix, "/galeria")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Voltar às categorias
      </Link>
      <PageHeader title={category.name as string} description={(category.description as string | null) ?? "Fotos desta categoria da galeria."} />
      <GalleryUsageBar usage={usage} />
      <GalleryPhotosManager
        category={category as GalleryCategory}
        photos={(photos ?? []) as GalleryPhoto[]}
        categories={(categories ?? []) as GalleryCategory[]}
        usage={usage}
      />
    </div>
  );
}
