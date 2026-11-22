"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { slugError } from "@/lib/tenant";
import type { ActionResult } from "@/lib/types";
import { onlyDigits } from "@/lib/utils";

const text = (formData: FormData, key: string, max = 500) => String(formData.get(key) ?? "").trim().slice(0, max) || null;
const url = (formData: FormData, key: string) => {
  const v = text(formData, key, 1000);
  return v && (v.startsWith("https://") || v.startsWith("http://") || v.startsWith("/")) ? v : null;
};

export async function saveSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  let session;
  try {
    session = await assertAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const companyId = session.companyId;

  const storeName = String(formData.get("store_name") ?? "").trim();
  if (storeName.length < 2) return { ok: false, error: "Informe o nome da loja." };

  const depositPct = Math.round(Number(formData.get("pix_deposit_pct") ?? 50));
  if (!Number.isFinite(depositPct) || depositPct < 1 || depositPct > 100) {
    return { ok: false, error: "O sinal via PIX deve ser entre 1% e 100%." };
  }
  const gaId = text(formData, "ga_id", 30);
  if (gaId && !/^G-[A-Z0-9]+$/i.test(gaId)) return { ok: false, error: "ID do Google Analytics inválido (formato G-XXXXXXXXXX)." };
  const pixelId = text(formData, "meta_pixel_id", 30);
  if (pixelId && !/^\d{5,20}$/.test(pixelId)) return { ok: false, error: "ID do Meta Pixel inválido (somente números)." };

  const payload = {
    store_name: storeName,
    tagline: text(formData, "tagline", 160),
    hero_title: text(formData, "hero_title", 160),
    hero_subtitle: text(formData, "hero_subtitle", 400),
    about: text(formData, "about", 5000),
    logo_url: url(formData, "logo_url"),
    hero_image_url: url(formData, "hero_image_url"),
    whatsapp: onlyDigits(String(formData.get("whatsapp") ?? "")) || null,
    phone: text(formData, "phone", 40),
    email: text(formData, "email", 160),
    notify_email: text(formData, "notify_email", 300),
    instagram: (text(formData, "instagram", 60) ?? "").replace(/^@/, "") || null,
    address: text(formData, "address", 300),
    city: text(formData, "city", 120),
    opening_hours: text(formData, "opening_hours", 160),
    maps_url: url(formData, "maps_url"),
    stats_clients: text(formData, "stats_clients", 30),
    stats_pieces: text(formData, "stats_pieces", 30),
    stats_followers: text(formData, "stats_followers", 30),
    ga_id: gaId,
    meta_pixel_id: pixelId,
    pix_key: text(formData, "pix_key", 100),
    pix_name: text(formData, "pix_name", 25),
    pix_city: text(formData, "pix_city", 15),
    pix_deposit_pct: depositPct,
  };

  const supabase = await createClient();
  const { error } = await supabase.from("settings").update(payload).eq("company_id", companyId);
  if (error) {
    if (/column/.test(error.message)) {
      return { ok: false, error: "Aplique as migrações de supabase/migrations no banco para salvar estes campos." };
    }
    return { ok: false, error: error.message };
  }

  // Nome e subdomínio ficam na tabela de empresas (só o servidor altera)
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const { data: current } = await supabase.from("companies").select("slug, name").eq("id", companyId).maybeSingle();
  if (current && (current.slug !== slug || current.name !== storeName)) {
    if (current.slug !== slug) {
      const err = slugError(slug);
      if (err) return { ok: false, error: err };
    }
    const service = createServiceClient();
    if (!service) return { ok: false, error: "Configure SUPABASE_SERVICE_ROLE_KEY no servidor para alterar o endereço do site." };
    const { error: companyError } = await service.from("companies").update({ slug, name: storeName }).eq("id", companyId);
    if (companyError) {
      return {
        ok: false,
        error: companyError.code === "23505" ? "Este endereço já está em uso por outra empresa." : companyError.message,
      };
    }
  }

  revalidatePath("/", "layout");
  return { ok: true, message: "Configurações salvas com sucesso!" };
}
