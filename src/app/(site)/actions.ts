"use server";

import { createPublicClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { onlyDigits } from "@/lib/utils";

export type QuoteFormState = { status: "idle" | "success" | "error"; message?: string };

export async function submitQuote(_prev: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  // honeypot anti-spam
  if (String(formData.get("website") ?? "").length > 0) return { status: "success", message: "Recebido!" };

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim() || null;
  const company = String(formData.get("company") ?? "").trim() || null;
  const message = String(formData.get("message") ?? "").trim() || null;
  const sizes = String(formData.get("sizes") ?? "").trim() || null;
  const productId = String(formData.get("product_id") ?? "").trim() || null;
  const productName = String(formData.get("product_name") ?? "").trim() || null;
  const quantityRaw = Number(formData.get("quantity"));
  const quantity = Number.isFinite(quantityRaw) && quantityRaw > 0 ? Math.round(quantityRaw) : null;
  const source = String(formData.get("source") ?? "site");

  if (name.length < 2) return { status: "error", message: "Informe o seu nome." };
  if (onlyDigits(phone).length < 10) return { status: "error", message: "Informe um telefone/WhatsApp válido com DDD." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "error", message: "E-mail inválido." };

  if (!isSupabaseConfigured()) {
    return { status: "success", message: "Pedido recebido (modo demonstração — configure o Supabase para salvar)." };
  }

  const { error } = await createPublicClient()
    .from("quote_requests")
    .insert({
      name,
      phone,
      email,
      company,
      message,
      sizes,
      quantity,
      product_id: productId && /^[0-9a-f-]{36}$/i.test(productId) ? productId : null,
      product_name: productName,
      source,
      status: "novo",
    });

  if (error) {
    console.error("submitQuote", error);
    return { status: "error", message: "Não foi possível enviar agora. Tente novamente ou fale pelo WhatsApp." };
  }

  return { status: "success", message: "Pedido enviado com sucesso! Em breve entraremos em contato." };
}
