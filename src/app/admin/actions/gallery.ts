"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { slugify } from "@/lib/utils";

/**
 * Galeria de fotos por categorias. Os limites do plano (categorias e fotos) são aplicados
 * pelo próprio banco (gatilho), então a mensagem de erro do plano chega pronta para o usuário.
 */

const done = (id?: string) => {
  revalidatePath("/admin/galeria");
  if (id) revalidatePath(`/admin/galeria/${id}`);
  revalidatePath("/", "layout");
};

const friendly = (message: string) =>
  /duplicate key|unique/i.test(message) ? "Já existe uma categoria com esse nome." : message;

export async function saveGalleryCategory(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const id = String(fd.get("id") ?? "").trim() || null;
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (name.length < 2) return { ok: false, error: "Informe o nome da categoria." };
  const sort = Math.round(Number(fd.get("sort_order")));
  const payload = {
    name,
    slug: slugify(name) || `categoria-${Date.now()}`,
    description: String(fd.get("description") ?? "").trim().slice(0, 300) || null,
    sort_order: Number.isFinite(sort) ? sort : 0,
    active: fd.get("active") === "on",
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("gallery_categories").update(payload).eq("id", id)
    : await supabase.from("gallery_categories").insert(payload);
  if (error) return { ok: false, error: friendly(error.message) };

  done(id ?? undefined);
  return { ok: true, message: id ? "Categoria atualizada." : "Categoria criada!" };
}

export async function deleteGalleryCategory(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("gallery_categories").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  done();
  return { ok: true };
}

export async function toggleGalleryCategory(id: string, active: boolean): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("gallery_categories").update({ active }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  done(id);
  return { ok: true };
}

/** Adiciona fotos já enviadas ao Storage. Para no limite do plano e informa quantas entraram. */
export async function addGalleryPhotos(categoryId: string, urls: string[]): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const clean = urls.filter((u) => /^https?:\/\//.test(u) || u.startsWith("/")).slice(0, 50);
  if (!clean.length) return { ok: false, error: "Nenhuma foto para adicionar." };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("gallery_photos")
    .select("sort_order")
    .eq("category_id", categoryId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  let order = (last?.sort_order ?? 0) + 1;

  // Uma por vez: o gatilho do plano barra a que passar do limite sem perder as anteriores
  let added = 0;
  for (const url of clean) {
    const { error } = await supabase.from("gallery_photos").insert({ category_id: categoryId, image_url: url, sort_order: order++ });
    if (error) {
      done(categoryId);
      return added
        ? { ok: false, error: `${added} foto(s) adicionada(s). ${error.message}` }
        : { ok: false, error: error.message };
    }
    added++;
  }
  done(categoryId);
  return { ok: true, message: `${added} foto(s) adicionada(s)!` };
}

export async function updateGalleryPhoto(id: string, data: { caption?: string | null; active?: boolean; category_id?: string }): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const payload: Record<string, unknown> = {};
  if (data.caption !== undefined) payload.caption = (data.caption ?? "").trim().slice(0, 200) || null;
  if (data.active !== undefined) payload.active = data.active;
  if (data.category_id) payload.category_id = data.category_id;
  const supabase = await createClient();
  const { error } = await supabase.from("gallery_photos").update(payload).eq("id", id);
  if (error) return { ok: false, error: error.message };
  done();
  return { ok: true, message: "Foto atualizada." };
}

/** Troca a foto de posição com a vizinha (-1 = antes, +1 = depois). */
export async function moveGalleryPhoto(id: string, direction: -1 | 1): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const supabase = await createClient();
  const { data: photo } = await supabase.from("gallery_photos").select("id, category_id").eq("id", id).maybeSingle();
  if (!photo) return { ok: false, error: "Foto não encontrada." };
  const { data: list } = await supabase
    .from("gallery_photos")
    .select("id, sort_order")
    .eq("category_id", photo.category_id)
    .order("sort_order")
    .order("created_at");
  const ids = (list ?? []).map((p) => p.id as string);
  const i = ids.indexOf(id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= ids.length) return { ok: true };
  [ids[i], ids[j]] = [ids[j], ids[i]];
  // Reescreve a ordem (1..n) para ficar consistente
  for (let k = 0; k < ids.length; k++) {
    const { error } = await supabase.from("gallery_photos").update({ sort_order: k + 1 }).eq("id", ids[k]);
    if (error) return { ok: false, error: error.message };
  }
  done(photo.category_id as string);
  return { ok: true };
}

export async function deleteGalleryPhoto(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("gallery_photos").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  done();
  return { ok: true };
}
