"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, QuoteItem, QuoteStatus } from "@/lib/types";

const VALID_STATUSES: QuoteStatus[] = ["novo", "em_andamento", "orcamento_enviado", "fechado", "perdido"];

export async function updateQuoteStatus(id: string, status: QuoteStatus): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  if (!VALID_STATUSES.includes(status)) return { ok: false, error: "Status inválido." };

  const supabase = await createClient();
  const { error } = await supabase.from("quote_requests").update({ status }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/orcamentos");
  revalidatePath(`/admin/orcamentos/${id}`);
  return { ok: true, message: "Status atualizado." };
}

export async function updateQuote(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "novo") as QuoteStatus;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!id || !VALID_STATUSES.includes(status)) return { ok: false, error: "Dados inválidos." };

  const supabase = await createClient();
  const { error } = await supabase.from("quote_requests").update({ status, notes }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/orcamentos");
  revalidatePath(`/admin/orcamentos/${id}`);
  return { ok: true, message: "Orçamento atualizado!" };
}

/** Define os valores unitários dos itens (usados no PDF/Word gerado pelo painel). */
export async function updateQuoteItemPrices(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "Dados inválidos." };

  const supabase = await createClient();
  const { data, error: readError } = await supabase.from("quote_requests").select("items").eq("id", id).maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  const items = (data?.items ?? []) as QuoteItem[];
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "Este orçamento não possui itens detalhados (pedido antigo de item único)." };
  }

  const next = items.map((item, i) => {
    const raw = String(formData.get(`price_${i}`) ?? "").trim().replace(/\./g, "").replace(",", ".");
    if (raw === "") return { ...item, unit_price: null };
    const value = Number(raw);
    return { ...item, unit_price: Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : item.unit_price };
  });

  const { error } = await supabase.from("quote_requests").update({ items: next }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/admin/orcamentos/${id}`);
  return { ok: true, message: "Valores atualizados! O PDF já sai com os novos preços." };
}

export async function deleteQuote(id: string): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("quote_requests").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/orcamentos");
  return { ok: true };
}
