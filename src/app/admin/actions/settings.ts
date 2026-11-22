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
  const pixKey = String(formData.get("pix_key") ?? "").trim() || null;
  const depositPct = Math.round(Number(formData.get("pix_deposit_pct") ?? 50));
  if (!Number.isFinite(depositPct) || depositPct < 1 || depositPct > 100) {
    return { ok: false, error: "O sinal via PIX deve ser entre 1% e 100%." };
  }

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
    pix_key: pixKey,
    pix_name: String(formData.get("pix_name") ?? "").trim().slice(0, 25) || null,
    pix_city: String(formData.get("pix_city") ?? "").trim().slice(0, 15) || null,
    pix_deposit_pct: depositPct,
  };

  const supabase = await createClient();
  const { error } = await supabase.from("settings").update(payload).eq("id", 1);
  if (error) {
    if (/pix_/.test(error.message)) {
      return { ok: false, error: "Aplique a migração supabase/migrations/20261123_seguranca_pix.sql para salvar os dados do PIX." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/sobre");
  revalidatePath("/contato");
  revalidatePath("/admin/configuracoes");
  return { ok: true, message: "Configurações salvas com sucesso!" };
}
