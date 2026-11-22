import { describe, expect, it } from "vitest";
import { buildPixPayload, crc16, normalizePixKey, sanitizeTxid } from "@/lib/pix";

describe("PIX (BR Code)", () => {
  it("calcula o CRC16-CCITT (vetor de teste padrão)", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("gera exatamente o exemplo do Manual do BR Code do Banco Central", () => {
    const payload = buildPixPayload({
      key: "123e4567-e12b-12d1-a456-426655440000",
      name: "Fulano de Tal",
      city: "BRASILIA",
    });
    expect(payload).toBe(
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
    );
  });

  it("inclui valor com 2 casas, txid e remove acentos do nome e da cidade", () => {
    const payload = buildPixPayload({
      key: "contato@63uniformes.com.br",
      name: "Confecção São João",
      city: "Palmas",
      amount: 600,
      txid: "ORC-261122-AB12CD",
    });
    expect(payload).toContain("5406600.00");
    expect(payload).toContain("5918Confeccao Sao Joao");
    expect(payload).toContain("6006Palmas");
    expect(payload).toContain("0515ORC261122AB12CD");
    // o CRC final confere com o restante do payload
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
  });

  it("normaliza chaves", () => {
    expect(normalizePixKey(" Contato@Loja.COM ")).toBe("contato@loja.com");
    expect(normalizePixKey("+55 (63) 99999-9999")).toBe("+5563999999999");
    expect(normalizePixKey("12.345.678/0001-90")).toBe("12345678000190");
    expect(sanitizeTxid("")).toBe("***");
  });
});
