"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCompany, getCurrentSettings } from "@/lib/auth";
import { DEMO_SETTINGS } from "@/lib/demo-data";
import { buildPixPayload, sanitizeTxid } from "@/lib/pix";
import { quoteItemsOf, quoteNumberOf, quoteTotals } from "@/lib/quote";
import type { ActionResult, QuoteItem, QuotePayment, QuoteRequest, QuoteStatus } from "@/lib/types";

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

/* ------------------------------------------------------------------ PIX */

/** Gera (ou refaz) a cobrança PIX do orçamento: sinal de X% do total, com QR Code e "copia e cola". */
export async function createPixCharge(id: string, percentRaw: number): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const company = await getCurrentCompany();
  if (company?.plan?.features?.pix === false) return { ok: false, error: "A cobrança PIX não está disponível no seu plano." };

  const percent = Math.round(Number(percentRaw));
  if (!Number.isFinite(percent) || percent < 1 || percent > 100) return { ok: false, error: "Percentual deve ser entre 1% e 100%." };

  const settings = (await getCurrentSettings()) ?? DEMO_SETTINGS;
  if (!settings.pix_key || !settings.pix_name || !settings.pix_city) {
    return { ok: false, error: "Cadastre chave, nome e cidade do PIX em Configurações antes de gerar a cobrança." };
  }

  const supabase = await createClient();
  const { data, error: readError } = await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  if (!data) return { ok: false, error: "Orçamento não encontrado." };

  const quote = data as QuoteRequest;
  const totals = quoteTotals(quoteItemsOf(quote));
  if (totals.subtotal === null || totals.subtotal <= 0) {
    return { ok: false, error: "Defina o valor unitário de todos os itens antes de gerar o PIX." };
  }

  const amount = Math.round(totals.subtotal * percent) / 100;
  const number = quoteNumberOf(quote);
  const txid = sanitizeTxid(number);
  let brcode: string;
  try {
    brcode = buildPixPayload({
      key: settings.pix_key,
      name: settings.pix_name,
      city: settings.pix_city,
      amount,
      txid,
      description: percent < 100 ? `Sinal ${number}` : number,
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const payment: QuotePayment = {
    method: "pix",
    percent,
    total: totals.subtotal,
    amount,
    txid,
    brcode,
    status: "pendente",
    created_at: new Date().toISOString(),
    paid_at: null,
  };

  const { error } = await supabase.from("quote_requests").update({ payment }).eq("id", id);
  if (error) {
    if (/payment/.test(error.message)) {
      return { ok: false, error: "Aplique a migração supabase/migrations/20261123_seguranca_pix.sql para usar o PIX." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/orcamentos/${id}`);
  return { ok: true, message: "Cobrança PIX gerada!" };
}

/** Marca a cobrança como paga / pendente, ou remove (status = null). */
export async function setPixStatus(id: string, status: "pago" | "pendente" | null): Promise<ActionResult> {
  try {
    await assertStaff();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const supabase = await createClient();
  const { data, error: readError } = await supabase.from("quote_requests").select("payment").eq("id", id).maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  const current = (data?.payment ?? null) as QuotePayment | null;
  if (!current && status) return { ok: false, error: "Este orçamento ainda não tem cobrança PIX." };

  const payment =
    status === null || !current
      ? null
      : { ...current, status, paid_at: status === "pago" ? new Date().toISOString() : null };

  const { error } = await supabase.from("quote_requests").update({ payment }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/admin/orcamentos/${id}`);
  return { ok: true, message: status === "pago" ? "Pagamento confirmado." : status === null ? "Cobrança removida." : "Pagamento reaberto." };
}
