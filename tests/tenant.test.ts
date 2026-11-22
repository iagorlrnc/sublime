import { describe, expect, it } from "vitest";
import { appUrl, devUrl, landingUrl, parseHost, slugError, slugFromName, tenantUrl } from "@/lib/tenant";

// NEXT_PUBLIC_ROOT_DOMAIN não definido nos testes -> padrão localhost:3000
describe("roteamento por host", () => {
  it("classifica landing, app, dev e sites das empresas", () => {
    expect(parseHost("localhost:3000")).toEqual({ kind: "landing" });
    expect(parseHost("www.localhost:3000")).toEqual({ kind: "landing" });
    expect(parseHost("app.localhost:3000")).toEqual({ kind: "app" });
    expect(parseHost("dev.localhost:3000")).toEqual({ kind: "dev" });
    expect(parseHost("63uniformes.localhost:3000")).toEqual({ kind: "tenant", slug: "63uniformes" });
    expect(parseHost("Malharia-Sao-Jose.localhost")).toEqual({ kind: "tenant", slug: "malharia-sao-jose" });
  });

  it("redireciona o endereço antigo admin.* e ignora hosts desconhecidos", () => {
    expect(parseHost("admin.localhost:3000")).toEqual({ kind: "legacy-admin" });
    expect(parseHost("projeto.vercel.app")).toEqual({ kind: "path" });
    expect(parseHost("a.b.localhost:3000")).toEqual({ kind: "path" });
    expect(parseHost("api.localhost:3000")).toEqual({ kind: "path" });
    expect(parseHost("")).toEqual({ kind: "path" });
  });

  it("monta os endereços da plataforma", () => {
    expect(landingUrl("/cadastro")).toBe("http://localhost:3000/cadastro");
    expect(appUrl("/")).toBe("http://app.localhost:3000");
    expect(devUrl("/empresas")).toBe("http://dev.localhost:3000/empresas");
    expect(tenantUrl("63uniformes", "/produtos")).toBe("http://63uniformes.localhost:3000/produtos");
  });
});

describe("subdomínio da empresa", () => {
  it("valida formato e reservados", () => {
    expect(slugError("63uniformes")).toBeNull();
    expect(slugError("malharia-sao-jose")).toBeNull();
    expect(slugError("a")).toMatch(/2 a 40/);
    expect(slugError("-abc")).toMatch(/hífen/);
    expect(slugError("Abc")).toMatch(/minúsculas/);
    expect(slugError("app")).toMatch(/reservado/);
    expect(slugError("dev")).toMatch(/reservado/);
  });

  it("sugere a partir do nome", () => {
    expect(slugFromName("Malharia São José Ltda.")).toBe("malharia-sao-jose-ltda");
    expect(slugFromName("  63 Uniformes  ")).toBe("63-uniformes");
  });
});
