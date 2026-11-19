"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { slugify } from "@/lib/utils";

function revalidateCategories() {
  revalidatePath("/");
  revalidatePath("/produtos");
  revalidatePath("/admin");
  revalidatePath("/admin/categorias");
  revalidatePath("/admin/produtos");
}

export async function saveCategory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim() || null;
  const name = String(formData.get("name") ?? "").trim();
  const slug = slugify(String(formData.get("slug") ?? "").trim() || name);

  if (name.length < 2) return { ok: false, error: "Informe o nome da categoria." };
  if (!slug) return { ok: false, error: "Slug inválido." };

  const sortOrderRaw = Number(formData.get("sort_order"));
  const payload = {
    name,
    slug,
    description: String(formData.get("description") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    sort_order: Number.isFinite(sortOrderRaw) ? Math.round(sortOrderRaw) : 0,
    active: formData.get("active") === "on",
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("categories").update(payload).eq("id", id)
    : await supabase.from("categories").insert(payload);

  if (error) {
    if (error.code === "23505") return { ok: false, error: "Já existe uma categoria com este slug." };
    return { ok: false, error: error.message };
  }

  revalidateCategories();
  if (!id) redirect(adminHref(await getAdminPrefix(), "/categorias"));
  return { ok: true, message: "Categoria salva com sucesso!" };
}

export async function toggleCategoryActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ active }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidateCategories();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidateCategories();
  return { ok: true };
}
