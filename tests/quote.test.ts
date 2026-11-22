import { describe, expect, it } from "vitest";
import {
  SIZE_TO_DEFINE,
  formatDocument,
  formatSizeGrid,
  generateQuoteNumber,
  paymentConditionOf,
  quoteItemsLabel,
  quoteItemsOf,
  quoteTotals,
} from "@/lib/quote";
import type { QuoteItem } from "@/lib/types";

const item = (over: Partial<QuoteItem> = {}): QuoteItem => ({
  product_id: "p1",
  product_slug: "camiseta",
  product_name: "Camiseta",
  fabric: "Algodão",
  color: "Azul",
  sizes: [
    { size: "M", quantity: 10 },
    { size: "G", quantity: 5 },
  ],
  quantity: 15,
  unit_price: 30,
  ...over,
});

describe("orçamento", () => {
  it("gera número no formato ORC-AAMMDD-XXXXXX sem caracteres ambíguos", () => {
    const n = generateQuoteNumber(new Date(2026, 10, 22));
    expect(n).toMatch(/^ORC-261122-[2-9A-HJ-NP-Z]{6}$/);
    const many = new Set(Array.from({ length: 2000 }, () => generateQuoteNumber()));
    expect(many.size).toBe(2000);
  });

  it("formata a grade de tamanhos", () => {
    expect(formatSizeGrid(item().sizes)).toBe("M: 10 · G: 5");
    expect(formatSizeGrid([{ size: SIZE_TO_DEFINE, quantity: 20 }])).toBe(SIZE_TO_DEFINE);
  });

  it("soma totais só quando todos os itens têm preço", () => {
    expect(quoteTotals([item(), item({ unit_price: 20, quantity: 10 })])).toMatchObject({ pieces: 25, subtotal: 650, allPriced: true });
    expect(quoteTotals([item(), item({ unit_price: null })])).toMatchObject({ subtotal: null, allPriced: false });
  });

  it("monta o item a partir de pedidos antigos (colunas legadas)", () => {
    const items = quoteItemsOf({ items: [], product_id: null, product_name: "Polo", quantity: 12, sizes: "10 M, 2 G" });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ product_name: "Polo", quantity: 12 });
    expect(quoteItemsLabel([item(), item(), item()])).toBe("Camiseta +2 itens");
  });

  it("formata CPF e CNPJ", () => {
    expect(formatDocument("12345678909")).toBe("123.456.789-09");
    expect(formatDocument("12345678000190")).toBe("12.345.678/0001-90");
  });

  it("descreve a condição de pagamento do PIX", () => {
    const base = { method: "pix" as const, txid: "X", brcode: "X", created_at: "2026-11-22T12:00:00Z" };
    expect(paymentConditionOf({ payment: { ...base, percent: 50, total: 1200, amount: 600, status: "pendente" } })).toBe(
      "Sinal de 50% via PIX (R$ 600,00); restante (R$ 600,00) na entrega.",
    );
    expect(paymentConditionOf({ payment: { ...base, percent: 100, total: 900, amount: 900, status: "pendente" } })).toBe(
      "Pagamento integral via PIX (R$ 900,00).",
    );
    expect(paymentConditionOf({ payment: null })).toBe("");
  });
});
