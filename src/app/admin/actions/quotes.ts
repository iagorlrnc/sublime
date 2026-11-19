"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, QuoteStatus } from "@/lib/types";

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
