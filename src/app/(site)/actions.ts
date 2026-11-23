"use server";

import { after } from "next/server";
import { createPublicClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { checkPublicSubmission } from "@/lib/antispam";
import { sendQuoteAlert } from "@/lib/notify";
import { onlyDigits } from "@/lib/utils";
import { getProductsBySlugs, getSettings, saveDemoQuote } from "@/lib/data";
import {
  MAX_QUOTE_ITEMS,
  QUOTE_CUSTOMIZATION_CHOICES,
  QUOTE_PAYMENT_CHOICES,
  SIZE_TO_DEFINE,
  formatSizeGrid,
  generateQuoteNumber,
  itemQuantity,
  quoteItemsLabel,
  quoteItemsText,
} from "@/lib/quote";
import type { QuoteItem, QuotePreferences, QuoteRequest, QuoteSizeQty, Settings } from "@/lib/types";

export type QuoteFormState = { status: "idle" | "success" | "error"; message?: string };

/**
 * Empresa dona dos orçamentos quando o banco usa o schema com várias empresas (company_id):
 * nesse schema a regra de segurança só aceita orçamento de uma empresa "no ar".
 * Em banco de empresa única a função não existe e o orçamento segue sem company_id.
 */
let quoteCompanyId: Promise<string | null> | null = null;
function getQuoteCompanyId(): Promise<string | null> {
  quoteCompanyId ??= (async () => {
    const slug = process.env.COMPANY_SLUG || "63uniformes";
    const { data, error } = await createPublicClient().rpc("get_public_company", { p_slug: slug });
    const company = Array.isArray(data) ? data[0] : data;
    if (error || !company?.id) return null;
    return String(company.id);
  })().catch(() => null);
  // não guarda falhas: tenta de novo na próxima requisição
  quoteCompanyId.then((id) => {
    if (!id) quoteCompanyId = null;
  });
  return quoteCompanyId;
}

async function withCompany<T extends Record<string, unknown>>(row: T): Promise<T & { company_id?: string }> {
  const companyId = await getQuoteCompanyId();
  return companyId ? { ...row, company_id: companyId } : row;
}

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
  if (formData.get("consent") !== "on") {
    return { status: "error", message: "Para enviar, aceite a Política de Privacidade." };
  }

  const spam = await checkPublicSubmission(String(formData.get("cf-turnstile-response") ?? "") || null);
  if (!spam.ok) return { status: "error", message: spam.error };

  if (!isSupabaseConfigured()) {
    return { status: "success", message: "Pedido recebido (modo demonstração — configure o Supabase para salvar)." };
  }

  // anon só tem INSERT (sem SELECT): o id é gerado aqui para o alerta apontar para o orçamento
  const id = crypto.randomUUID();
  const { error } = await createPublicClient()
    .from("quote_requests")
    .insert(await withCompany({
      id,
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
    }));

  if (error) {
    console.error("submitQuote", error);
    return { status: "error", message: "Não foi possível enviar agora. Tente novamente ou fale pelo WhatsApp." };
  }

  after(() => sendQuoteAlert({ id, name, phone, email, company, message, summary: productName, quantity, source }));

  return { status: "success", message: "Pedido enviado com sucesso! Em breve entraremos em contato." };
}

/* ===================================================================
 * ORÇAMENTO COM VÁRIOS ITENS (carrinho de orçamento)
 * =================================================================== */

export interface QuoteCartPayload {
  customer: {
    name: string;
    phone: string;
    email?: string;
    document?: string;
    company?: string;
    address?: string;
    city?: string;
  };
  message?: string;
  preferences?: QuotePreferences;
  items: { product_slug: string; color?: string | null; sizes: QuoteSizeQty[] }[];
  /** honeypot anti-spam */
  website?: string;
  /** aceite da Política de Privacidade (LGPD) */
  consent?: boolean;
  /** token do Cloudflare Turnstile (quando configurado) */
  turnstileToken?: string | null;
}

export type QuoteCompanyInfo = Pick<Settings, "store_name" | "address" | "city" | "phone" | "whatsapp" | "email" | "instagram" | "pix_key">;

export type QuoteCartResult =
  | { ok: true; quote: QuoteRequest; settings: QuoteCompanyInfo; saved: boolean; message: string }
  | { ok: false; error: string };

const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);

function isMissingColumnError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "PGRST204" || error.code === "42703" || /column/i.test(error.message ?? "");
}

export async function submitQuoteCart(payload: QuoteCartPayload): Promise<QuoteCartResult> {
  const settings = await getSettings();
  const company: QuoteCompanyInfo = {
    store_name: settings.store_name,
    address: settings.address,
    city: settings.city,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    email: settings.email,
    instagram: settings.instagram,
    pix_key: settings.pix_key ?? null,
  };

  const c = payload?.customer ?? ({} as QuoteCartPayload["customer"]);
  const name = str(c.name, 120);
  const phone = str(c.phone, 40);
  const email = str(c.email, 160) || null;
  const document = onlyDigits(c.document) || null;
  const companyName = str(c.company, 160) || null;
  const address = str(c.address, 300) || null;
  const city = str(c.city, 120) || null;
  const message = str(payload?.message, 2000) || null;

  if (name.length < 2) return { ok: false, error: "Informe o seu nome." };
  if (onlyDigits(phone).length < 10) return { ok: false, error: "Informe um telefone/WhatsApp válido com DDD." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "E-mail inválido." };
  if (document && document.length !== 11 && document.length !== 14) {
    return { ok: false, error: "CPF (11 dígitos) ou CNPJ (14 dígitos) inválido." };
  }
  if (payload?.consent !== true) return { ok: false, error: "Para enviar, aceite a Política de Privacidade." };

  const rawItems = Array.isArray(payload?.items) ? payload.items.slice(0, MAX_QUOTE_ITEMS) : [];
  if (rawItems.length === 0) return { ok: false, error: "Adicione pelo menos um produto ao orçamento." };

  // Nome, tecido e preço vêm do catálogo — nunca do navegador (uma única consulta para todos os itens).
  const catalog = await getProductsBySlugs(rawItems.map((raw) => str(raw?.product_slug, 200)));
  const items: QuoteItem[] = [];
  for (const raw of rawItems) {
    const product = catalog.get(str(raw?.product_slug, 200));
    if (!product) continue;
    const color = product.colors.find((col) => col.name === raw.color)?.name ?? null;
    const grid = new Map<string, number>();
    for (const s of Array.isArray(raw.sizes) ? raw.sizes : []) {
      const size = product.sizes.includes(String(s?.size)) ? String(s.size) : SIZE_TO_DEFINE;
      const qty = Math.min(100000, Math.max(0, Math.round(Number(s?.quantity) || 0)));
      if (qty > 0) grid.set(size, (grid.get(size) ?? 0) + qty);
    }
    if (grid.size === 0) continue;
    const order = [...product.sizes, SIZE_TO_DEFINE];
    const sizes = [...grid.entries()]
      .map(([size, quantity]) => ({ size, quantity }))
      .sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size));
    items.push({
      product_id: product.id,
      product_slug: product.slug,
      product_name: product.name,
      fabric: product.fabric,
      color,
      sizes,
      quantity: itemQuantity(sizes),
      unit_price: product.price,
    });
  }
  if (items.length === 0) return { ok: false, error: "Os produtos do orçamento não estão mais disponíveis." };

  const prefs = payload?.preferences ?? {};
  const preferences: QuotePreferences = {
    customization: (prefs.customization ?? []).filter((v) => (QUOTE_CUSTOMIZATION_CHOICES as readonly string[]).includes(v)),
    customization_other: str(prefs.customization_other, 80) || null,
    payment_methods: (prefs.payment_methods ?? []).filter((v) => (QUOTE_PAYMENT_CHOICES as readonly string[]).includes(v)),
    delivery: prefs.delivery === "retirada" || prefs.delivery === "envio" ? prefs.delivery : null,
  };

  const now = new Date();
  const quote: QuoteRequest = {
    id: crypto.randomUUID(),
    quote_number: generateQuoteNumber(now),
    name,
    phone,
    email,
    company: companyName,
    document,
    address,
    city,
    items,
    preferences,
    product_id: items.length === 1 ? items[0].product_id : null,
    product_name: quoteItemsLabel(items),
    quantity: items.reduce((sum, i) => sum + i.quantity, 0),
    sizes: items.length === 1 ? formatSizeGrid(items[0].sizes, ", ") : null,
    message,
    source: "site_carrinho",
    status: "novo",
    notes: null,
    created_at: now.toISOString(),
  };

  // honeypot: finge sucesso sem salvar
  if (str(payload?.website).length > 0) {
    return { ok: true, quote, settings: company, saved: false, message: "Recebido!" };
  }

  const spam = await checkPublicSubmission(payload?.turnstileToken);
  if (!spam.ok) return { ok: false, error: spam.error };

  if (!isSupabaseConfigured()) {
    saveDemoQuote(quote);
    return {
      ok: true,
      quote,
      settings: company,
      saved: false,
      message: "Orçamento gerado (modo demonstração — configure o Supabase para salvar no painel).",
    };
  }

  // anon só tem permissão de INSERT (sem SELECT), por isso o id é gerado aqui.
  const { created_at: _createdAt, ...quoteRow } = quote;
  void _createdAt;
  const row = await withCompany(quoteRow);
  const supabase = createPublicClient();
  let { error } = await supabase.from("quote_requests").insert(row);

  // Número do orçamento é único no banco: em caso de colisão (raríssima) gera outro e tenta de novo
  for (let attempt = 0; attempt < 3 && error?.code === "23505" && /quote_number/.test(error.message ?? ""); attempt++) {
    quote.quote_number = generateQuoteNumber(now);
    row.quote_number = quote.quote_number;
    ({ error } = await supabase.from("quote_requests").insert(row));
  }

  // Banco ainda sem a migração (colunas novas): salva no formato antigo, com tudo na mensagem.
  if (error && isMissingColumnError(error)) {
    console.warn("submitQuoteCart: aplique supabase/migrations/20261122_orcamento_varios_itens.sql —", error.message);
    const legacyMessage = [
      `Orçamento ${quote.quote_number}`,
      quoteItemsText(items),
      document ? `CPF/CNPJ: ${document}` : null,
      address || city ? `Endereço: ${[address, city].filter(Boolean).join(" - ")}` : null,
      preferences.customization?.length ? `Personalização: ${preferences.customization.join(", ")}` : null,
      preferences.customization_other ? `Outra personalização: ${preferences.customization_other}` : null,
      preferences.payment_methods?.length ? `Pagamento: ${preferences.payment_methods.join(", ")}` : null,
      preferences.delivery ? `Entrega: ${preferences.delivery === "envio" ? "Envio" : "Retirada na loja"}` : null,
      message ? `\n${message}` : null,
    ]
      .filter(Boolean)
      .join("\n");
    ({ error } = await supabase.from("quote_requests").insert(await withCompany({
      id: quote.id,
      name,
      phone,
      email,
      company: companyName,
      product_id: quote.product_id,
      product_name: quote.product_name,
      quantity: quote.quantity,
      sizes: quote.sizes,
      message: legacyMessage,
      source: quote.source,
      status: "novo",
    })));
  }

  if (error) {
    console.error("submitQuoteCart", error);
    return { ok: false, error: "Não foi possível enviar agora. Tente novamente ou fale pelo WhatsApp." };
  }

  after(() =>
    sendQuoteAlert({
      id: quote.id,
      number: quote.quote_number,
      name,
      phone,
      email,
      company: companyName,
      city,
      message,
      items,
      source: quote.source,
    }),
  );

  return { ok: true, quote, settings: company, saved: true, message: "Orçamento enviado! Em breve entraremos em contato." };
}
