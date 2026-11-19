"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminHref, getAdminPrefix } from "@/lib/admin-path";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

// --------------------------------------------------------------------- BANNERS
export async function saveBanner(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 2) return { ok: false, error: "Informe o título do banner." };

  const sortOrderRaw = Number(formData.get("sort_order"));
  const payload = {
    title,
    subtitle: String(formData.get("subtitle") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    button_label: String(formData.get("button_label") ?? "").trim() || null,
    button_link: String(formData.get("button_link") ?? "").trim() || null,
    sort_order: Number.isFinite(sortOrderRaw) ? Math.round(sortOrderRaw) : 0,
    active: formData.get("active") === "on",
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("banners").update(payload).eq("id", id)
    : await supabase.from("banners").insert(payload);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/banners");
  if (!id) redirect(adminHref(await getAdminPrefix(), "/banners"));
  return { ok: true, message: "Banner salvo com sucesso!" };
}

export async function toggleBannerActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("banners").update({ active }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/banners");
  return { ok: true };
}

export async function deleteBanner(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("banners").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/banners");
  return { ok: true };
}

// ----------------------------------------------------------------- DEPOIMENTOS
export async function saveTestimonial(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim() || null;
  const name = String(formData.get("name") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Informe o nome do cliente." };
  if (content.length < 5) return { ok: false, error: "Informe o depoimento." };

  const ratingRaw = Number(formData.get("rating"));
  const sortOrderRaw = Number(formData.get("sort_order"));
  const payload = {
    name,
    company: String(formData.get("company") ?? "").trim() || null,
    content,
    rating: Number.isFinite(ratingRaw) ? Math.min(5, Math.max(1, Math.round(ratingRaw))) : 5,
    sort_order: Number.isFinite(sortOrderRaw) ? Math.round(sortOrderRaw) : 0,
    active: formData.get("active") === "on",
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("testimonials").update(payload).eq("id", id)
    : await supabase.from("testimonials").insert(payload);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/depoimentos");
  return { ok: true, message: id ? "Depoimento atualizado!" : "Depoimento adicionado!" };
}

export async function toggleTestimonialActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("testimonials").update({ active }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/depoimentos");
  return { ok: true };
}

export async function deleteTestimonial(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("testimonials").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/depoimentos");
  return { ok: true };
}

// ------------------------------------------------------------------------- FAQ
export async function saveFaq(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim() || null;
  const question = String(formData.get("question") ?? "").trim();
  const answer = String(formData.get("answer") ?? "").trim();
  if (question.length < 4) return { ok: false, error: "Informe a pergunta." };
  if (answer.length < 4) return { ok: false, error: "Informe a resposta." };

  const sortOrderRaw = Number(formData.get("sort_order"));
  const payload = {
    question,
    answer,
    sort_order: Number.isFinite(sortOrderRaw) ? Math.round(sortOrderRaw) : 0,
    active: formData.get("active") === "on",
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("faqs").update(payload).eq("id", id)
    : await supabase.from("faqs").insert(payload);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/faq");
  return { ok: true, message: id ? "Pergunta atualizada!" : "Pergunta adicionada!" };
}

export async function toggleFaqActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("faqs").update({ active }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/faq");
  return { ok: true };
}

export async function deleteFaq(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("faqs").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/faq");
  return { ok: true };
}
