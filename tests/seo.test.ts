import { describe, expect, it } from "vitest";
import { jsonLdString, localBusinessJsonLd, productJsonLd } from "@/lib/seo";
import { DEMO_PRODUCTS, DEMO_SETTINGS } from "@/lib/demo-data";

describe("dados estruturados (JSON-LD)", () => {
  it("não permite fechar a tag <script>", () => {
    const out = jsonLdString({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });

  it("gera ClothingStore com endereço e Instagram", () => {
    const ld = localBusinessJsonLd(DEMO_SETTINGS, "https://63uniformes.exemplo.com.br");
    expect(ld["@type"]).toBe("ClothingStore");
    expect(ld.address.addressCountry).toBe("BR");
    expect(ld.sameAs?.[0]).toContain("instagram.com");
  });

  it("gera Product com oferta em BRL quando há preço", () => {
    const product = DEMO_PRODUCTS.find((p) => p.price !== null)!;
    const ld = productJsonLd(product, DEMO_SETTINGS, "https://63uniformes.exemplo.com.br");
    expect(ld.url).toBe(`https://63uniformes.exemplo.com.br/produtos/${product.slug}`);
    expect(ld.offers?.priceCurrency).toBe("BRL");
    expect(ld.offers?.price).toBe(product.price!.toFixed(2));
    expect(ld.image.every((u) => u.startsWith("http"))).toBe(true);
  });
});
