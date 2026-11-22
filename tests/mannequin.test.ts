import { describe, expect, it } from "vitest";
import { detectGarmentType, getDefaultBody, recommendBestSize } from "@/lib/mannequin";
import { DEMO_PRODUCTS } from "@/lib/demo-data";
import type { Product } from "@/lib/types";

const withName = (name: string): Product => ({ ...DEMO_PRODUCTS[0], name, slug: "x", category: null, fabric: null });

describe("provador virtual", () => {
  it("identifica o tipo de peça pelo nome", () => {
    expect(detectGarmentType(withName("Camisa de Pesca Manga Longa UV50+"))).toBe("pesca");
    expect(detectGarmentType(withName("Camisa Polo Empresarial"))).toBe("polo");
    expect(detectGarmentType(withName("Uniforme de Futebol"))).toBe("esportivo");
    expect(detectGarmentType(withName("Camisa Profissional Refletiva"))).toBe("profissional");
    expect(detectGarmentType(withName("Camiseta Algodão"))).toBe("camiseta");
  });

  it("recomenda tamanho maior para um corpo maior", () => {
    const product = DEMO_PRODUCTS.find((p) => p.sizes.length >= 4 && p.size_chart.rows.length >= 4)!;
    const order = product.sizes;
    const base = getDefaultBody("masculino", false);
    const small = recommendBestSize({ ...base, chest: 86, waist: 74, shoulders: 40 }, product)!;
    const large = recommendBestSize({ ...base, chest: 118, waist: 106, shoulders: 50 }, product)!;
    expect(order.indexOf(large.size)).toBeGreaterThan(order.indexOf(small.size));
  });
});
