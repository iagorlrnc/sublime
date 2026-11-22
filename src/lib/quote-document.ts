/**
 * Geração do orçamento a partir do modelo em public/docs (Modelo_Orcamento_63_Uniformes.docx):
 *  - fillQuoteDocx: preenche o próprio modelo Word com os dados do cliente e dos itens;
 *  - renderQuotePdf: desenha o mesmo layout do modelo em PDF (para o cliente baixar).
 * Funciona no navegador e no servidor (pdf-lib + jszip, sem dependências nativas).
 */
import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { QUOTE_CUSTOMIZATION_CHOICES, QUOTE_PAYMENT_CHOICES, type QuoteDocumentData } from "./quote";

// Cores do modelo
const BRAND = hex("0000AC");
const TINT = hex("E9E9F8");
const TINT_2 = hex("F5F5FC");
const BORDER = hex("C9C9E6");
const INK = hex("1F2430");
const MUTED = hex("6B7280");
const WHITE = rgb(1, 1, 1);

const GENERAL_CONDITIONS = [
  "Orçamento sem compromisso: este documento não constitui pedido, contrato nem reserva de produção.",
  "A produção só começa após a aprovação da arte e a confirmação do pagamento da entrada; o prazo conta a partir desse momento.",
  "Alterações de arte, modelo ou grade após a aprovação podem alterar o valor e o prazo.",
  "Pode haver pequenas variações de tonalidade entre lotes e entre a tela e o material impresso ou bordado.",
  "A conferência da grade de tamanhos, nomes e números antes da produção é responsabilidade do cliente.",
  "Após a validade informada, valores e condições podem ser reajustados.",
];

function hex(h: string): RGB {
  const n = parseInt(h, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/* ------------------------------------------------------------------ LOGO */

/** PNG 1x1 transparente (substitui o logo do modelo quando a empresa não enviou um logo PNG). */
const TRANSPARENT_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),
  (c) => c.charCodeAt(0),
);

const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/**
 * Baixa o logo da empresa (PNG ou JPG) para usar no PDF/Word. Funciona no navegador e no servidor.
 * Caminhos relativos (/images/...) precisam de `origin` no servidor.
 */
export async function loadLogo(url: string | null | undefined, origin?: string): Promise<Uint8Array | null> {
  if (!url) return null;
  try {
    const full = /^https?:\/\//.test(url) ? url : origin ? new URL(url, origin).toString() : url;
    const res = await fetch(full);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return isPng(bytes) || isJpg(bytes) ? bytes : null;
  } catch {
    return null;
  }
}

/** Extrai a imagem do logo embutida no modelo .docx. */
export async function extractTemplateLogo(template: ArrayBuffer | Uint8Array): Promise<Uint8Array | null> {
  const zip = await JSZip.loadAsync(template);
  const file = zip.file(/^word\/media\/.+\.(png|jpe?g)$/i)[0];
  return file ? file.async("uint8array") : null;
}

/* ------------------------------------------------------------------ PDF */

/** Helvetica padrão do PDF só aceita WinAnsi: remove o que não puder ser codificado. */
function safe(text: string) {
  return text
    .normalize("NFC")
    .replace(/\t/g, " ")
    .replace(/[^\n\x20-\x7E\xA0-\xFF–—‘’“”•…€]/g, "");
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const paragraph of safe(text).split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) out.push(line);
      // palavra maior que a largura: quebra por caractere
      let rest = word;
      while (font.widthOfTextAtSize(rest, size) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > maxWidth) cut--;
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    out.push(line);
  }
  return out;
}

type Align = "left" | "center" | "right";

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
}

export async function renderQuotePdf(data: QuoteDocumentData, logo?: Uint8Array | null): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Orçamento ${data.number} — ${data.company.name}`);
  pdf.setAuthor(data.company.name);
  pdf.setSubject("Orçamento sem compromisso");
  pdf.setCreator(data.company.name);

  const fonts: Fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    italic: await pdf.embedFont(StandardFonts.HelveticaOblique),
  };
  const logoImage = logo ? await pdf.embedPng(logo).catch(() => pdf.embedJpg(logo).catch(() => null)) : null;

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const X0 = 52.65;
  const W = 490;
  const TOP = PAGE_H - 37;
  const BOTTOM = 62; // espaço do rodapé

  let page: PDFPage = pdf.addPage([PAGE_W, PAGE_H]);
  let y = TOP;

  const newPage = () => {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    y = TOP;
  };
  const ensure = (h: number) => {
    if (y - h < BOTTOM) newPage();
  };

  const drawText = (
    text: string,
    x: number,
    baseline: number,
    opts: { size?: number; font?: PDFFont; color?: RGB; align?: Align; width?: number; spacing?: number } = {},
  ) => {
    const size = opts.size ?? 9;
    const font = opts.font ?? fonts.regular;
    const t = safe(text);
    const spacing = opts.spacing ?? 0;
    const textWidth = font.widthOfTextAtSize(t, size) + spacing * Math.max(0, t.length - 1);
    let dx = x;
    if (opts.align === "center" && opts.width) dx = x + (opts.width - textWidth) / 2;
    if (opts.align === "right" && opts.width) dx = x + opts.width - textWidth;
    if (spacing) {
      let cx = dx;
      for (const ch of t) {
        page.drawText(ch, { x: cx, y: baseline, size, font, color: opts.color ?? INK });
        cx += font.widthOfTextAtSize(ch, size) + spacing;
      }
      return;
    }
    page.drawText(t, { x: dx, y: baseline, size, font, color: opts.color ?? INK });
  };

  const box = (x: number, top: number, w: number, h: number, fill?: RGB, border: RGB | null = BORDER, borderWidth = 0.5) => {
    page.drawRectangle({
      x,
      y: top - h,
      width: w,
      height: h,
      color: fill,
      borderColor: border ?? undefined,
      borderWidth: border ? borderWidth : 0,
    });
  };

  const sectionTitle = (title: string) => {
    ensure(40);
    y -= 12;
    drawText(title.toUpperCase(), X0, y - 9, { size: 9.5, font: fonts.bold, color: BRAND, spacing: 1 });
    y -= 14;
    page.drawLine({ start: { x: X0, y }, end: { x: X0 + W, y }, thickness: 0.75, color: BORDER });
    y -= 6;
  };

  const checkbox = (x: number, baseline: number, checked: boolean) => {
    page.drawRectangle({ x, y: baseline - 1, width: 8, height: 8, borderColor: BRAND, borderWidth: 0.8, color: checked ? BRAND : undefined });
    if (checked) {
      page.drawLine({ start: { x: x + 1.6, y: baseline + 3 }, end: { x: x + 3.4, y: baseline + 1 }, thickness: 1.2, color: WHITE });
      page.drawLine({ start: { x: x + 3.4, y: baseline + 1 }, end: { x: x + 6.6, y: baseline + 5.8 }, thickness: 1.2, color: WHITE });
    }
  };

  /* ---------- Cabeçalho ---------- */
  const headerH = 62;
  if (logoImage) {
    page.drawImage(logoImage, { x: X0, y: y - 60, width: 60, height: 60 });
  }
  const infoX = X0 + 82.5;
  drawText(data.company.name.toUpperCase(), infoX, y - 16, { size: 17, font: fonts.bold, color: BRAND });
  let infoY = y - 30;
  for (const line of [data.company.cnpj ? `CNPJ: ${data.company.cnpj}` : null, data.company.addressLine, data.company.contactLine]) {
    if (!line) continue;
    for (const l of wrap(line, fonts.regular, 8, 232)) {
      drawText(l, infoX, infoY, { size: 8, color: MUTED });
      infoY -= 10;
    }
  }
  const rightX = X0 + 315;
  drawText("ORÇAMENTO", rightX, y - 22, { size: 22, font: fonts.bold, color: BRAND, align: "right", width: 175, spacing: 0.5 });
  box(X0 + W - 115, y - 30, 115, 15, BRAND, BRAND);
  drawText("SEM COMPROMISSO", X0 + W - 115, y - 41.2, { size: 7.5, font: fonts.bold, color: WHITE, align: "center", width: 115, spacing: 1.2 });
  y -= Math.max(headerH, y - infoY) + 10;

  /* ---------- Faixa de dados do orçamento ---------- */
  const metaCols = [
    { label: "Orçamento nº", value: data.number, w: 100 },
    { label: "Data de emissão", value: data.issuedAt, w: 130 },
    { label: "Validade da proposta", value: data.validUntil, w: 130 },
    { label: "Vendedor(a)", value: data.seller, w: 130 },
  ];
  {
    const h = 34;
    let x = X0;
    for (const c of metaCols) {
      box(x, y, c.w, h, TINT, WHITE, 1.5);
      drawText(c.label.toUpperCase(), x + 6.5, y - 11, { size: 6.5, font: fonts.bold, color: MUTED, spacing: 0.6 });
      const valueLines = wrap(c.value, fonts.bold, 9.5, c.w - 12);
      drawText(valueLines[0] ?? "", x + 6.5, y - 25, { size: valueLines[0] && valueLines[0].length > 22 ? 8 : 9.5, font: fonts.bold });
      x += c.w;
    }
    y -= h;
  }

  /* ---------- Dados do cliente ---------- */
  sectionTitle("Dados do cliente");
  const labelCell = (label: string, x: number, w: number, h: number) => {
    box(x, y, w, h, TINT);
    const lines = wrap(label, fonts.bold, 8, w - 11);
    const blockH = lines.length * 9;
    lines.forEach((l, i) => drawText(l, x + 5.5, y - (h - blockH) / 2 - 7 - i * 9, { size: 8, font: fonts.bold, color: BRAND }));
  };
  const valueCell = (value: string, x: number, w: number, h: number) => {
    box(x, y, w, h);
    const lines = wrap(value, fonts.regular, 9, w - 11);
    const blockH = lines.length * 11;
    lines.forEach((l, i) => drawText(l, x + 5.5, y - (h - blockH) / 2 - 8.5 - i * 11, { size: 9 }));
  };
  const rowHeight = (values: { text: string; w: number }[]) =>
    Math.max(19, ...values.map((v) => wrap(v.text, fonts.regular, 9, v.w - 11).length * 11 + 8));

  const clientRows: [string, string, string?, string?][] = [
    ["Cliente / Razão social", data.customer.name],
    ["CPF / CNPJ", data.customer.document, "Contato", data.customer.contact],
    ["Telefone / WhatsApp", data.customer.phone, "E-mail", data.customer.email],
    ["Endereço", data.customer.address],
  ];
  for (const [l1, v1, l2, v2] of clientRows) {
    if (l2 === undefined) {
      const h = rowHeight([{ text: v1, w: 375 }]);
      ensure(h);
      labelCell(l1, X0, 115, h);
      valueCell(v1, X0 + 115, 375, h);
      y -= h;
    } else {
      const h = rowHeight([
        { text: v1, w: 155 },
        { text: v2 ?? "", w: 165 },
      ]);
      ensure(h);
      labelCell(l1, X0, 115, h);
      valueCell(v1, X0 + 115, 155, h);
      labelCell(l2, X0 + 270, 55, h);
      valueCell(v2 ?? "", X0 + 325, 165, h);
      y -= h;
    }
  }

  /* ---------- Itens ---------- */
  sectionTitle("Itens do orçamento");
  const cols = [
    { label: "Nº", w: 26, align: "center" as Align },
    { label: "DESCRIÇÃO (MODELO, TECIDO, COR)", w: 194, align: "left" as Align },
    { label: "TAM. / GRADE", w: 75, align: "center" as Align },
    { label: "QTD.", w: 40, align: "center" as Align },
    { label: "UNIT. (R$)", w: 75, align: "right" as Align },
    { label: "TOTAL (R$)", w: 80, align: "right" as Align },
  ];
  const drawItemsHeader = () => {
    const h = 20;
    ensure(h + 20);
    let x = X0;
    for (const c of cols) {
      box(x, y, c.w, h, BRAND, BRAND);
      const lines = wrap(c.label, fonts.bold, 7, c.w - 8);
      lines.forEach((l, i) =>
        drawText(l, x + 4, y - h / 2 - 2.5 + ((lines.length - 1) * 8) / 2 - i * 8, { size: 7, font: fonts.bold, color: WHITE, align: c.align, width: c.w - 8 }),
      );
      x += c.w;
    }
    y -= h;
  };
  drawItemsHeader();
  const rowsToDraw = Math.max(data.items.length, 3);
  for (let r = 0; r < rowsToDraw; r++) {
    const item = data.items[r];
    const cells = [String(r + 1), item?.description ?? "", item?.sizes ?? "", item?.quantity ?? "", item?.unit ?? "", item?.total ?? ""];
    const wrapped = cells.map((c, i) => wrap(c, i === 1 ? fonts.regular : fonts.regular, 8.5, cols[i].w - 9));
    const h = Math.max(19, ...wrapped.map((l) => l.length * 10.5 + 8));
    if (y - h < BOTTOM) {
      newPage();
      drawItemsHeader();
    }
    let x = X0;
    cols.forEach((c, i) => {
      box(x, y, c.w, h, r % 2 === 1 ? TINT_2 : undefined);
      const lines = wrapped[i];
      const blockH = lines.length * 10.5;
      lines.forEach((l, li) => {
        const isFirstDescLine = i === 1 && li === 0;
        drawText(l, x + 4.5, y - (h - blockH) / 2 - 8 - li * 10.5, {
          size: i === 0 ? 8 : 8.5,
          font: isFirstDescLine ? fonts.bold : fonts.regular,
          color: i === 0 || (i === 1 && li > 0) ? MUTED : INK,
          align: c.align,
          width: c.w - 9,
        });
      });
      x += c.w;
    });
    y -= h;
  }

  /* ---------- Observações + totais ---------- */
  y -= 10;
  const obsLines = wrap(data.observations, fonts.regular, 8.5, 250 - 13);
  const totalsRows = [
    { label: "SUBTOTAL", value: data.subtotal },
    { label: "DESCONTO", value: data.discount },
    { label: "FRETE / TAXAS", value: data.shipping },
    { label: "TOTAL", value: data.total },
  ];
  const totalsH = totalsRows.length * 19;
  const obsH = Math.max(totalsH, 18 + obsLines.length * 10.5 + 6);
  ensure(obsH);
  box(X0, y, 250, obsH);
  drawText("OBSERVAÇÕES", X0 + 6.5, y - 12, { size: 7.5, font: fonts.bold, color: BRAND, spacing: 0.8 });
  obsLines.forEach((l, i) => drawText(l, X0 + 6.5, y - 25 - i * 10.5, { size: 8.5 }));
  totalsRows.forEach((t, i) => {
    const top = y - i * 19;
    const isTotal = t.label === "TOTAL";
    box(X0 + 270, top, 110, 19, isTotal ? BRAND : TINT, isTotal ? BRAND : BORDER);
    drawText(t.label, X0 + 276, top - 12.5, { size: 8, font: fonts.bold, color: isTotal ? WHITE : BRAND });
    box(X0 + 380, top, 110, 19, isTotal ? TINT : undefined);
    drawText(`R$ ${t.value}`, X0 + 380, top - 12.5, { size: isTotal ? 9.5 : 9, font: isTotal ? fonts.bold : fonts.regular, align: "right", width: 104 });
  });
  y -= obsH;

  /* ---------- Personalização e condições ---------- */
  sectionTitle("Personalização e condições comerciais");
  {
    const half = W / 2;
    ensure(150);
    box(X0, y, half, 18, TINT);
    box(X0 + half, y, half, 18, TINT);
    drawText("PERSONALIZAÇÃO E ENTREGA", X0 + 6.5, y - 12, { size: 7.5, font: fonts.bold, color: BRAND, spacing: 0.6 });
    drawText("FORMA DE PAGAMENTO", X0 + half + 6.5, y - 12, { size: 7.5, font: fonts.bold, color: BRAND, spacing: 0.6 });
    y -= 18;

    const optH = 54;
    box(X0, y, half, optH);
    box(X0 + half, y, half, optH);
    const grid = (options: string[], selected: string[], x: number) => {
      options.forEach((opt, i) => {
        const cx = x + 8 + (i % 2) * 115;
        const by = y - 15 - Math.floor(i / 2) * 15;
        checkbox(cx, by, selected.includes(opt));
        drawText(opt, cx + 12, by, { size: 8.5 });
      });
    };
    const custom = [...QUOTE_CUSTOMIZATION_CHOICES] as string[];
    grid(custom, data.customization, X0);
    // "Outro" (6º item da grade de personalização)
    {
      const cx = X0 + 8 + 115;
      const by = y - 15 - 2 * 15;
      checkbox(cx, by, Boolean(data.customizationOther));
      drawText(`Outro: ${data.customizationOther || "________"}`, cx + 12, by, { size: 8.5 });
    }
    grid([...QUOTE_PAYMENT_CHOICES], data.payments, X0 + half);
    y -= optH;

    const lineRow = (left: (x: number, baseline: number) => void, rightLabel: string, rightValue: string) => {
      const h = 19;
      box(X0, y, half, h);
      box(X0 + half, y, half, h);
      left(X0 + 6.5, y - 12.5);
      drawText(rightLabel, X0 + half + 6.5, y - 12.5, { size: 8, font: fonts.bold, color: BRAND });
      const lw = fonts.bold.widthOfTextAtSize(safe(rightLabel), 8);
      drawText(rightValue, X0 + half + 10 + lw, y - 12.5, { size: 8.5 });
      y -= h;
    };
    lineRow(
      (x, b) => {
        drawText("Entrega:", x, b, { size: 8, font: fonts.bold, color: BRAND });
        checkbox(x + 42, b, data.delivery === "retirada");
        drawText("Retirada na loja", x + 54, b, { size: 8.5 });
        checkbox(x + 135, b, data.delivery === "envio");
        drawText("Envio", x + 147, b, { size: 8.5 });
      },
      "Condição de pagamento:",
      data.paymentCondition,
    );
    lineRow(
      (x, b) => {
        drawText("Prazo de produção / data prevista:", x, b, { size: 8, font: fonts.bold, color: BRAND });
        const lw = fonts.bold.widthOfTextAtSize("Prazo de produção / data prevista:", 8);
        drawText(data.productionTime, x + lw + 4, b, { size: 8.5 });
      },
      "Chave PIX:",
      data.pixKey,
    );
  }

  /* ---------- Condições gerais ---------- */
  sectionTitle("Condições gerais");
  for (const c of GENERAL_CONDITIONS) {
    const lines = wrap(c, fonts.regular, 8, W - 14);
    ensure(lines.length * 10 + 3);
    page.drawCircle({ x: X0 + 4, y: y - 6.2, size: 1.3, color: BRAND });
    lines.forEach((l, i) => drawText(l, X0 + 12, y - 8.5 - i * 10, { size: 8 }));
    y -= lines.length * 10 + 3;
  }

  /* ---------- Rodapé em todas as páginas ---------- */
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: X0, y: 44 }, end: { x: X0 + W, y: 44 }, thickness: 0.75, color: BORDER });
    const left = safe(data.company.footerLine);
    const right = safe(`Orçamento gerado em ${data.generatedAt}   ·   Página ${i + 1} de ${pages.length}`);
    p.drawText(left, { x: X0, y: 32, size: 7.5, font: fonts.regular, color: MUTED });
    p.drawText(right, { x: X0 + W - fonts.regular.widthOfTextAtSize(right, 7.5), y: 32, size: 7.5, font: fonts.regular, color: MUTED });
  });

  return pdf.save();
}

/* ------------------------------------------------------------------ DOCX */

function xmlEscape(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function reEscape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Conteúdo de <w:t> com quebras de linha convertidas em <w:br/>. */
function wText(value: string) {
  return value
    .split("\n")
    .map((l) => xmlEscape(l))
    .join('</w:t><w:br/><w:t xml:space="preserve">');
}

const EMPTY_T = '<w:t xml:space="preserve"></w:t>';

/** Preenche a primeira célula/parágrafo vazio depois do rótulo. */
function fillAfterLabel(xml: string, label: string, value: string) {
  const at = xml.indexOf(`>${xmlEscape(label)}</w:t>`);
  if (at < 0 || !value) return xml;
  const slot = xml.indexOf(EMPTY_T, at);
  if (slot < 0) return xml;
  return xml.slice(0, slot) + `<w:t xml:space="preserve">${wText(value)}</w:t>` + xml.slice(slot + EMPTY_T.length);
}

function fillMoneyAfterLabel(xml: string, label: string, value: string) {
  const at = xml.indexOf(`>${label}</w:t>`);
  if (at < 0 || !value) return xml;
  const token = '<w:t xml:space="preserve">R$ </w:t>';
  const slot = xml.indexOf(token, at);
  if (slot < 0) return xml;
  return xml.slice(0, slot) + `<w:t xml:space="preserve">R$ ${xmlEscape(value)}</w:t>` + xml.slice(slot + token.length);
}

/** Troca ☐ por ☒ na caixa cujo rótulo vem logo em seguida. */
function checkBox(xml: string, label: string) {
  const re = new RegExp(`☐(</w:t></w:r><w:r><w:rPr>(?:(?!</w:r>).)*?<w:t xml:space="preserve"> ${reEscape(xmlEscape(label))}(?=[\\s<:]))`);
  return xml.replace(re, "☒$1");
}

/** Acrescenta um texto (fonte normal) logo após um rótulo em negrito. */
function appendAfterLabel(xml: string, label: string, value: string) {
  if (!value) return xml;
  const token = `>${xmlEscape(label)}</w:t></w:r>`;
  const run =
    '<w:r><w:rPr><w:rFonts w:ascii="Arial" w:cs="Arial" w:eastAsia="Arial" w:hAnsi="Arial"/><w:color w:val="1F2430"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>' +
    `<w:t xml:space="preserve"> ${wText(value)}</w:t></w:r>`;
  return xml.replace(token, token + run);
}

function replaceText(xml: string, from: string, to: string) {
  return xml.replace(`>${xmlEscape(from)}</w:t>`, `>${wText(to)}</w:t>`);
}

function fillItemsTable(xml: string, items: QuoteDocumentData["items"]) {
  const anchor = xml.indexOf(">TAM. / GRADE</w:t>");
  if (anchor < 0) return xml;
  const tblStart = xml.lastIndexOf("<w:tbl>", anchor);
  const tblEnd = xml.indexOf("</w:tbl>", anchor);
  const table = xml.slice(tblStart, tblEnd);
  const rows = table.match(/<w:tr>[\s\S]*?<\/w:tr>/g) ?? [];
  if (rows.length < 3) return xml;
  const [header, oddRow, evenRow] = rows;
  const firstRowAt = table.indexOf(rows[1]);
  const lastRow = rows[rows.length - 1];
  const rowsEnd = table.lastIndexOf(lastRow) + lastRow.length;

  const total = Math.max(rows.length - 1, items.length);
  const built: string[] = [];
  for (let i = 0; i < total; i++) {
    const tpl = i % 2 === 0 ? oddRow : evenRow;
    let row = tpl.replace(/(<w:t xml:space="preserve">)\d+(<\/w:t>)/, `$1${i + 1}$2`);
    const item = items[i];
    if (item) {
      for (const value of [item.description, item.sizes, item.quantity, item.unit, item.total]) {
        row = row.replace(EMPTY_T, `<w:t xml:space="preserve">${wText(value)}</w:t>`);
      }
    }
    built.push(row);
  }
  void header;
  const newTable = table.slice(0, firstRowAt) + built.join("") + table.slice(rowsEnd);
  return xml.slice(0, tblStart) + newTable + xml.slice(tblEnd);
}

function removeParagraphContaining(xml: string, text: string) {
  const at = xml.indexOf(text);
  if (at < 0) return xml;
  const start = xml.lastIndexOf("<w:p>", at);
  const end = xml.indexOf("</w:p>", at) + "</w:p>".length;
  return xml.slice(0, start) + xml.slice(end);
}

/** Preenche o modelo Word (public/docs) com os dados do orçamento. */
export async function fillQuoteDocx(
  template: ArrayBuffer | Uint8Array,
  data: QuoteDocumentData,
  logo?: Uint8Array | null,
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template);

  // Logo: o modelo traz uma imagem PNG; troca pelo logo da empresa (PNG) ou deixa em branco
  const media = zip.file(/^word\/media\/.+\.png$/i)[0];
  if (media) zip.file(media.name, logo && isPng(logo) ? logo : TRANSPARENT_PNG);

  const docFile = zip.file("word/document.xml");
  if (!docFile) throw new Error("Modelo de orçamento inválido (word/document.xml ausente).");
  let xml = await docFile.async("string");

  // Cabeçalho da empresa
  xml = replaceText(xml, "63 UNIFORMES", data.company.name.toUpperCase());
  xml = replaceText(xml, "CNPJ: [00.000.000/0000-00]", data.company.cnpj ? `CNPJ: ${data.company.cnpj}` : "");
  xml = replaceText(xml, "[Endereço completo] · [Cidade/UF]", data.company.addressLine);
  xml = replaceText(xml, "[Telefone/WhatsApp] · [E-mail] · [@instagram]", data.company.contactLine);

  // Faixa do orçamento
  xml = fillAfterLabel(xml, "Orçamento nº", data.number);
  xml = fillAfterLabel(xml, "Data de emissão", data.issuedAt);
  xml = fillAfterLabel(xml, "Validade da proposta", data.validUntil);
  xml = fillAfterLabel(xml, "Vendedor(a)", data.seller);

  // Cliente
  xml = fillAfterLabel(xml, "Cliente / Razão social", data.customer.name);
  xml = fillAfterLabel(xml, "CPF / CNPJ", data.customer.document);
  xml = fillAfterLabel(xml, "Contato", data.customer.contact);
  xml = fillAfterLabel(xml, "Telefone / WhatsApp", data.customer.phone);
  xml = fillAfterLabel(xml, "E-mail", data.customer.email);
  xml = fillAfterLabel(xml, "Endereço", data.customer.address);

  // Itens
  xml = fillItemsTable(xml, data.items);
  xml = removeParagraphContaining(xml, "Para mais itens, pressione Tab");

  // Observações e totais
  xml = fillAfterLabel(xml, "OBSERVAÇÕES", data.observations);
  xml = fillMoneyAfterLabel(xml, "SUBTOTAL", data.subtotal);
  xml = fillMoneyAfterLabel(xml, "DESCONTO", data.discount);
  xml = fillMoneyAfterLabel(xml, "FRETE / TAXAS", data.shipping);
  xml = fillMoneyAfterLabel(xml, "TOTAL", data.total);

  // Caixas de seleção
  for (const c of data.customization) xml = checkBox(xml, c);
  for (const p of data.payments) xml = checkBox(xml, p);
  if (data.customizationOther) {
    xml = checkBox(xml, "Outro");
    xml = xml.replace("Outro: ________", `Outro: ${xmlEscape(data.customizationOther)}`);
  }
  if (data.delivery === "retirada") xml = checkBox(xml, "Retirada na loja");
  if (data.delivery === "envio") xml = checkBox(xml, "Envio");

  xml = appendAfterLabel(xml, "Condição de pagamento:", data.paymentCondition);
  xml = appendAfterLabel(xml, "Prazo de produção / data prevista:", data.productionTime);
  xml = appendAfterLabel(xml, "Chave PIX:", data.pixKey);

  zip.file("word/document.xml", xml);

  const footer = zip.file("word/footer1.xml");
  if (footer) {
    let f = await footer.async("string");
    f = f.replace("63 Uniformes · [Telefone/WhatsApp] · [E-mail]", xmlEscape(data.company.footerLine));
    f = f.replace(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/, xmlEscape(data.generatedAt));
    zip.file("word/footer1.xml", f);
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
