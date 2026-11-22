import { getCurrentCompany } from "./auth";
import { createClient } from "./supabase/server";

/** Uso e limites da galeria da empresa logada. */
export async function getGalleryUsage() {
  const company = await getCurrentCompany();
  const supabase = await createClient();
  const [cats, photos] = await Promise.all([
    supabase.from("gallery_categories").select("id", { count: "exact", head: true }),
    supabase.from("gallery_photos").select("id", { count: "exact", head: true }),
  ]);
  const plan = company?.plan ?? null;
  const maxCategories = plan ? (plan.max_gallery_categories ?? null) : 0;
  const maxPhotos = plan ? (plan.max_gallery_photos ?? null) : 0;
  const enabled = Boolean(plan) && plan?.features?.galeria !== false && maxCategories !== 0 && maxPhotos !== 0;
  return {
    enabled,
    planName: plan?.name ?? null,
    usage: { categories: cats.count ?? 0, photos: photos.count ?? 0, maxCategories, maxPhotos },
  };
}
