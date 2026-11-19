"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, ColorOption, SizeChart } from "@/lib/types";
import { parseList, slugify } from "@/lib/utils";

function revalidateCatalog(slug?: string) {
  revalidatePath("/");
  revalidatePath("/produtos");
  if (slug) revalidatePath(`/produtos/${slug}`);
  revalidatePath("/admin");
  revalidatePath("/admin/produtos");
}

function parseJsonField<T>(raw: FormDataEntryValue | null, fallback: T): T {
  try {
    return raw ? (JSON.parse(String(raw)) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim() || null;
  const name = String(formData.get("name") ?? "").trim();
  const slugInput = String(formData.get("slug") ?? "").trim();
  const slug = slugify(slugInput || name);

  if (name.length < 2) return { ok: false, error: "Informe o nome do produto." };
  if (!slug) return { ok: false, error: "Slug inválido." };

  const priceStr = String(formData.get("price") ?? "").replace(",", ".").trim();
  const priceNum = priceStr === "" ? null : Number(priceStr);
  if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) {
    return { ok: false, error: "Preço inválido." };
  }

  const minQtyRaw = Number(formData.get("min_quantity"));
  const minQuantity = Number.isFinite(minQtyRaw) && minQtyRaw > 0 ? Math.round(minQtyRaw) : 1;
  const sortOrderRaw = Number(formData.get("sort_order"));
  const sortOrder = Number.isFinite(sortOrderRaw) ? Math.round(sortOrderRaw) : 0;

  const colors = parseJsonField<ColorOption[]>(formData.get("colors_json"), []).filter((c) => c.name?.trim());
  const sizes = parseJsonField<string[]>(formData.get("sizes_json"), []).filter(Boolean);
  const images = parseJsonField<string[]>(formData.get("images_json"), []).filter(Boolean);
  const sizeChart = parseJsonField<SizeChart>(formData.get("size_chart_json"), { columns: [], rows: [] });
  const customization = formData.getAll("customization").map((v) => String(v).trim()).filter(Boolean);
  const customExtra = parseList(formData.get("customization_extra"));
  const allCustomization = Array.from(new Set([...customization, ...customExtra]));

  const payload = {
    name,
    slug,
    short_description: String(formData.get("short_description") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    category_id: String(formData.get("category_id") ?? "").trim() || null,
    price: priceNum,
    price_note: String(formData.get("price_note") ?? "").trim() || "a partir de",
    min_quantity: minQuantity,
    production_time: String(formData.get("production_time") ?? "").trim() || null,
    fabric: String(formData.get("fabric") ?? "").trim() || null,
    customization: allCustomization,
    colors,
    sizes,
    size_chart: {
      columns: (sizeChart.columns ?? []).map((c) => String(c).trim()).filter(Boolean),
      rows: (sizeChart.rows ?? [])
        .filter((r) => String(r.size ?? "").trim())
        .map((r) => ({
          size: String(r.size).trim(),
          values: (r.values ?? []).map((v) => String(v ?? "").trim()),
        })),
    },
    images,
    tags: parseList(formData.get("tags")),
    featured: formData.get("featured") === "on",
    active: formData.get("active") === "on",
    sort_order: sortOrder,
  };

  const supabase = await createClient();
  let error;
  if (id) {
    ({ error } = await supabase.from("products").update(payload).eq("id", id));
  } else {
    ({ error } = await supabase.from("products").insert(payload));
  }

  if (error) {
    if (error.code === "23505") return { ok: false, error: "Já existe um produto com este slug (URL)." };
    return { ok: false, error: `Erro ao salvar produto: ${error.message}` };
  }

  revalidateCatalog(slug);
  if (!id) redirect(adminHref(await getAdminPrefix(), "/produtos"));
  return { ok: true, message: "Produto atualizado com sucesso!" };
}

export async function toggleProductField(id: string, field: "active" | "featured", value: boolean): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("products").update({ [field]: value }).eq("id", id).select("slug").maybeSingle();
  if (error) return { ok: false, error: error.message };

  revalidateCatalog(data?.slug);
  return { ok: true };
}

export async function duplicateProduct(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { data: original, error: fetchError } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (fetchError || !original) return { ok: false, error: "Produto não encontrado." };

  const suffix = Math.random().toString(36).slice(2, 6);
  const { id: _id, created_at: _c, updated_at: _u, views: _v, ...rest } = original;
  const { error } = await supabase.from("products").insert({
    ...rest,
    name: `${original.name} (cópia)`,
    slug: `${original.slug}-${suffix}`,
    active: false,
    featured: false,
    views: 0,
  });

  if (error) return { ok: false, error: error.message };
  revalidateCatalog();
  return { ok: true, message: "Produto duplicado como rascunho." };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("products").delete().eq("id", id).select("slug").maybeSingle();
  if (error) return { ok: false, error: error.message };

  revalidateCatalog(data?.slug);
  return { ok: true };
}
