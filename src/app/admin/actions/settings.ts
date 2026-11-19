"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { onlyDigits } from "@/lib/utils";

export async function saveSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const storeName = String(formData.get("store_name") ?? "").trim();
  if (storeName.length < 2) return { ok: false, error: "Informe o nome da loja." };

  const instagram = String(formData.get("instagram") ?? "").trim().replace(/^@/, "") || null;
  const whatsapp = onlyDigits(String(formData.get("whatsapp") ?? "")) || null;

  const payload = {
    store_name: storeName,
    tagline: String(formData.get("tagline") ?? "").trim() || null,
    hero_title: String(formData.get("hero_title") ?? "").trim() || null,
    hero_subtitle: String(formData.get("hero_subtitle") ?? "").trim() || null,
    about: String(formData.get("about") ?? "").trim() || null,
    whatsapp,
    phone: String(formData.get("phone") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim() || null,
    instagram,
    address: String(formData.get("address") ?? "").trim() || null,
    city: String(formData.get("city") ?? "").trim() || null,
    opening_hours: String(formData.get("opening_hours") ?? "").trim() || null,
    maps_url: String(formData.get("maps_url") ?? "").trim() || null,
    stats_clients: String(formData.get("stats_clients") ?? "").trim() || null,
    stats_pieces: String(formData.get("stats_pieces") ?? "").trim() || null,
    stats_followers: String(formData.get("stats_followers") ?? "").trim() || null,
  };

  const supabase = await createClient();
  const { error } = await supabase.from("settings").update(payload).eq("id", 1);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/", "layout");
  revalidatePath("/sobre");
  revalidatePath("/contato");
  revalidatePath("/admin/configuracoes");
  return { ok: true, message: "Configurações salvas com sucesso!" };
}
