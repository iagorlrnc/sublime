import type { QuoteItem, QuotePreferences, QuoteRequest, QuoteSizeQty, Settings } from "./types";

/** Modelo de orçamento (Word) usado para gerar o documento preenchido e o PDF. */
export const QUOTE_TEMPLATE_PATH = "/docs/Modelo_Orcamento_63_Uniformes.docx";

/** Validade padrão da proposta, em dias. */
export const QUOTE_VALIDITY_DAYS = 15;

/** Tamanho usado quando o cliente ainda não escolheu (ou o produto não tem grade). */
export const SIZE_TO_DEFINE = "A definir";

/** Opções exatamente como aparecem nas caixas de seleção do modelo. */
export const QUOTE_CUSTOMIZATION_CHOICES = ["Serigrafia", "Bordado", "Sublimação", "DTF", "Sem personalização"] as const;
export const QUOTE_PAYMENT_CHOICES = ["PIX", "Dinheiro", "Cartão de crédito", "Cartão de débito", "Boleto", "Transferência"] as const;

export const MAX_QUOTE_ITEMS = 40;

export function itemQuantity(sizes: QuoteSizeQty[]) {
  return sizes.reduce((sum, s) => sum + (Number.isFinite(s.quantity) ? s.quantity : 0), 0);
}

/** "M: 10 · G: 5" — ou só "10" quando o tamanho é "A definir". */
export function formatSizeGrid(sizes: QuoteSizeQty[], separator = " · ") {
  if (sizes.length === 1 && sizes[0].size === SIZE_TO_DEFINE) return SIZE_TO_DEFINE;
  return sizes.map((s) => `${s.size}: ${s.quantity}`).join(separator);
}

/** Itens de um orçamento; para pedidos antigos (item único) monta o item a partir das colunas legadas. */
export function quoteItemsOf(q: Pick<QuoteRequest, "items" | "product_id" | "product_name" | "quantity" | "sizes">): QuoteItem[] {
  if (Array.isArray(q.items) && q.items.length > 0) return q.items;
  if (!q.product_name && !q.quantity && !q.sizes) return [];
  const quantity = q.quantity ?? 0;
  return [
    {
      product_id: q.product_id,
      product_slug: null,
      product_name: q.product_name || "Orçamento geral",
      fabric: null,
      color: null,
      sizes: [{ size: q.sizes || SIZE_TO_DEFINE, quantity }],
      quantity,
      unit_price: null,
    },
  ];
}

export function quoteTotals(items: QuoteItem[]) {
  const pieces = items.reduce((sum, i) => sum + i.quantity, 0);
  const allPriced = items.length > 0 && items.every((i) => i.unit_price !== null);
  const subtotal = items.reduce((sum, i) => sum + (i.unit_price ?? 0) * i.quantity, 0);
  return { pieces, subtotal: allPriced ? subtotal : null, partialSubtotal: subtotal, allPriced };
}

/** Resumo curto para listas: "Camiseta Dry Fit +2 itens". */
export function quoteItemsLabel(items: QuoteItem[]) {
  if (items.length === 0) return "Orçamento geral";
  if (items.length === 1) return items[0].product_name;
  return `${items[0].product_name} +${items.length - 1} ${items.length - 1 === 1 ? "item" : "itens"}`;
}

/** Texto completo dos itens (usado em mensagens, CSV e no fallback sem as colunas novas). */
export function quoteItemsText(items: QuoteItem[]) {
  return items
    .map((i, idx) =>
      [
        `${idx + 1}. ${i.product_name}`,
        i.color ? `cor ${i.color}` : null,
        `tam. ${formatSizeGrid(i.sizes, ", ")}`,
        `${i.quantity} pç${i.quantity === 1 ? "" : "s"}`,
      ]
        .filter(Boolean)
        .join(" — "),
    )
    .join("\n");
}

export function generateQuoteNumber(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  const ymd = `${String(date.getFullYear()).slice(2)}${p(date.getMonth() + 1)}${p(date.getDate())}`;
  // 6 caracteres aleatórios criptográficos (sem 0/O/1/I para não confundir ao ditar): ~887 milhões por dia
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const rand = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `ORC-${ymd}-${rand}`;
}

export function quoteNumberOf(q: Pick<QuoteRequest, "quote_number" | "id">) {
  return q.quote_number || `ORC-${q.id.slice(0, 8).toUpperCase()}`;
}

function formatDateBR(d: Date, withTime = false) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "America/Araguaina",
  }).format(d);
}

export function formatMoney(value: number | null | undefined) {
  if (value === null || value === undefined) return "";
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function formatDocument(value: string | null | undefined) {
  const d = (value ?? "").replace(/\D/g, "");
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return value ?? "";
}

/** Dados já formatados para preencher o modelo (DOCX) e desenhar o PDF. */
export interface QuoteDocumentData {
  company: { name: string; cnpj: string | null; addressLine: string; contactLine: string; footerLine: string };
  number: string;
  issuedAt: string;
  validUntil: string;
  generatedAt: string;
  seller: string;
  customer: { name: string; document: string; contact: string; phone: string; email: string; address: string };
  items: {
    description: string;
    sizes: string;
    quantity: string;
    unit: string;
    total: string;
  }[];
  observations: string;
  subtotal: string;
  discount: string;
  shipping: string;
  total: string;
  customization: string[];
  customizationOther: string;
  payments: string[];
  delivery: "retirada" | "envio" | null;
  paymentCondition: string;
  productionTime: string;
  pixKey: string;
}

export function buildQuoteDocument(
  q: QuoteRequest,
  settings: Pick<Settings, "store_name" | "address" | "city" | "phone" | "whatsapp" | "email" | "instagram">,
  extra: { productionTime?: string | null; cnpj?: string | null; pixKey?: string | null } = {},
): QuoteDocumentData {
  const issued = new Date(q.created_at);
  const valid = new Date(issued.getTime() + QUOTE_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
  const items = quoteItemsOf(q);
  const totals = quoteTotals(items);
  const prefs: QuotePreferences = q.preferences ?? {};
  const instagram = settings.instagram ? `@${settings.instagram.replace(/^@/, "")}` : null;
  const phone = settings.phone || settings.whatsapp || null;

  const observations = [
    q.message,
    totals.allPriced ? null : "Itens sem valor unitário serão cotados pela nossa equipe.",
  ]
    .filter(Boolean)
    .join("\n");

  const customerAddress = [q.address, q.city].filter(Boolean).join(" · ");

  return {
    company: {
      name: settings.store_name,
      cnpj: extra.cnpj ?? null,
      addressLine: [settings.address, settings.city].filter(Boolean).join(" · "),
      contactLine: [phone, settings.email, instagram].filter(Boolean).join(" · "),
      footerLine: [settings.store_name, phone, settings.email].filter(Boolean).join(" · "),
    },
    number: quoteNumberOf(q),
    issuedAt: formatDateBR(issued),
    validUntil: `${formatDateBR(valid)} (${QUOTE_VALIDITY_DAYS} dias)`,
    generatedAt: formatDateBR(new Date(), true),
    seller: "",
    customer: {
      name: q.company || q.name,
      document: formatDocument(q.document),
      contact: q.name,
      phone: q.phone,
      email: q.email ?? "",
      address: customerAddress,
    },
    items: items.map((i) => ({
      description: [i.product_name, i.fabric ? `Tecido: ${i.fabric}` : null, i.color ? `Cor: ${i.color}` : null]
        .filter(Boolean)
        .join("\n"),
      sizes: formatSizeGrid(i.sizes, "\n"),
      quantity: String(i.quantity),
      unit: formatMoney(i.unit_price),
      total: i.unit_price === null ? "" : formatMoney(i.unit_price * i.quantity),
    })),
    observations,
    subtotal: totals.allPriced ? formatMoney(totals.subtotal) : "",
    discount: "",
    shipping: "",
    total: totals.allPriced ? formatMoney(totals.subtotal) : "",
    customization: prefs.customization ?? [],
    customizationOther: prefs.customization_other ?? "",
    payments: prefs.payment_methods ?? [],
    delivery: prefs.delivery ?? null,
    paymentCondition: paymentConditionOf(q),
    productionTime: extra.productionTime ?? "",
    pixKey: extra.pixKey ?? "",
  };
}

/** "Sinal de 50% via PIX (R$ 600,00) — pago em 23/11/2026; restante na entrega." */
export function paymentConditionOf(q: Pick<QuoteRequest, "payment">) {
  const p = q.payment;
  if (!p) return "";
  const paid = p.status === "pago" && p.paid_at ? ` — pago em ${formatDateBR(new Date(p.paid_at))}` : "";
  if (p.percent >= 100) return `Pagamento integral via PIX (R$ ${formatMoney(p.amount)})${paid}.`;
  return `Sinal de ${p.percent}% via PIX (R$ ${formatMoney(p.amount)})${paid}; restante (R$ ${formatMoney(p.total - p.amount)}) na entrega.`;
}

/** Nome de arquivo seguro: orcamento-ORC-261122-AB12. */
export function quoteFileName(number: string, ext: "pdf" | "docx") {
  return `orcamento-${number.replace(/[^A-Za-z0-9-]/g, "")}.${ext}`;
}
