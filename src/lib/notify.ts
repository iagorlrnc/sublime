import type { QuoteItem } from "./types";
import { formatSizeGrid } from "./quote";
import { PLATFORM_NAME, appUrl } from "./tenant";

/**
 * Alerta por e-mail para a equipe quando chega um novo pedido de orçamento.
 * Usa a API HTTP do Resend (https://resend.com) — sem dependência extra.
 * Desativado automaticamente se RESEND_API_KEY ou QUOTE_NOTIFY_EMAIL não estiverem definidos.
 * Falhas são apenas registradas: nunca impedem o cliente de enviar o orçamento.
 */

export interface QuoteAlert {
  id: string;
  number?: string | null;
  name: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  city?: string | null;
  message?: string | null;
  items?: QuoteItem[];
  summary?: string | null;
  quantity?: number | null;
  source: string;
}

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function isQuoteAlertEnabled() {
  return Boolean(process.env.RESEND_API_KEY);
}

/**
 * Envia o aviso para os e-mails da empresa (Configurações > e-mail de avisos, ou o e-mail de contato).
 * QUOTE_NOTIFY_EMAIL (opcional) recebe cópia de todos os orçamentos da plataforma.
 */
export async function sendQuoteAlert(target: { to: string[]; storeName: string }, q: QuoteAlert): Promise<void> {
  if (!isQuoteAlertEnabled()) return;

  const copy = (process.env.QUOTE_NOTIFY_EMAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const to = [...new Set([...target.to, ...copy])];
  if (!to.length) return;
  const from = process.env.NOTIFY_FROM_EMAIL || `${PLATFORM_NAME} <onboarding@resend.dev>`;
  const link = appUrl(`/orcamentos/${q.id}`);
  const title = `Novo orçamento${q.number ? ` ${q.number}` : ""} — ${q.name}`;

  const itemsHtml = q.items?.length
    ? `<ul>${q.items
        .map(
          (i) =>
            `<li><strong>${esc(i.product_name)}</strong>${i.color ? ` · ${esc(i.color)}` : ""} — ${esc(
              formatSizeGrid(i.sizes, ", "),
            )} (${i.quantity} pç)</li>`,
        )
        .join("")}</ul>`
    : `<p>${esc(q.summary ?? "Orçamento geral")}${q.quantity ? ` — ${q.quantity} pç` : ""}</p>`;

  const html = `
    <div style="font-family:Arial,sans-serif;font-size:14px;color:#0f172a">
      <h2 style="margin:0 0 12px">${esc(title)}</h2>
      <p><strong>Cliente:</strong> ${esc(q.name)}${q.company ? ` (${esc(q.company)})` : ""}<br/>
      <strong>WhatsApp:</strong> ${esc(q.phone)}<br/>
      ${q.email ? `<strong>E-mail:</strong> ${esc(q.email)}<br/>` : ""}
      ${q.city ? `<strong>Cidade:</strong> ${esc(q.city)}<br/>` : ""}
      <strong>Origem:</strong> ${esc(q.source)}</p>
      <h3 style="margin:16px 0 4px">Itens</h3>
      ${itemsHtml}
      ${q.message ? `<h3 style="margin:16px 0 4px">Mensagem</h3><p style="white-space:pre-line">${esc(q.message)}</p>` : ""}
      ${link ? `<p style="margin-top:20px"><a href="${esc(link)}" style="background:#1d1fd8;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Abrir no painel</a></p>` : ""}
    </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject: title, html, reply_to: q.email || undefined }),
      cache: "no-store",
    });
    if (!res.ok) console.error("sendQuoteAlert: Resend respondeu", res.status, await res.text());
  } catch (e) {
    console.error("sendQuoteAlert", e);
  }
}
