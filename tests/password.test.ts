import { describe, expect, it } from "vitest";
import { validatePassword } from "@/lib/password";

describe("política de senha", () => {
  it("recusa senhas fracas", () => {
    expect(validatePassword("abc123")).toMatch(/mínimo 10/);
    expect(validatePassword("somenteletras")).toMatch(/letras e números/);
    expect(validatePassword("1234567890")).toMatch(/letras e números/);
    expect(validatePassword("Senha1234567")).toMatch(/comum/);
    expect(validatePassword("joaosilva2026", "joaosilva@empresa.com")).toMatch(/e-mail/);
  });

  it("aceita senha forte", () => {
    expect(validatePassword("Uniforme-Azul-2026", "admin@63uniformes.com.br")).toBeNull();
  });
});
