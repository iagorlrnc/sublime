import { describe, expect, it } from "vitest";
import { takeRateLimit } from "@/lib/antispam";

describe("limite de envios por IP", () => {
  it("permite 5 envios em 10 minutos e bloqueia o 6º", () => {
    const t0 = 1_000_000;
    const key = `teste:${Math.random()}`;
    for (let i = 0; i < 5; i++) expect(takeRateLimit(key, t0 + i * 1000)).toBe(true);
    expect(takeRateLimit(key, t0 + 6000)).toBe(false);
  });

  it("libera de novo depois da janela", () => {
    const t0 = 2_000_000;
    const key = `teste:${Math.random()}`;
    for (let i = 0; i < 5; i++) takeRateLimit(key, t0);
    expect(takeRateLimit(key, t0 + 10 * 60 * 1000 + 1)).toBe(true);
  });

  it("IPs diferentes não se afetam", () => {
    const t0 = 3_000_000;
    for (let i = 0; i < 5; i++) takeRateLimit("ip:a", t0);
    expect(takeRateLimit("ip:b", t0)).toBe(true);
  });
});
