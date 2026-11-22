import { headers } from "next/headers";
import { parseHost } from "./tenant";

/**
 * Prefixo das rotas do painel: "" no subdomínio próprio (app.* / dev.*) ou
 * "/admin" / "/dev" quando acessado por caminho (previews *.vercel.app).
 */
async function hostKind() {
  const h = await headers();
  return parseHost(h.get("x-forwarded-host") ?? h.get("host")).kind;
}

export async function getAdminPrefix(): Promise<string> {
  return (await hostKind()) === "app" ? "" : "/admin";
}

export async function getDevPrefix(): Promise<string> {
  return (await hostKind()) === "dev" ? "" : "/dev";
}

export function adminHref(prefix: string, path: string): string {
  if (!prefix) return path;
  return path === "/" ? prefix : `${prefix}${path}`;
}

/** Mesmo formato para o painel dev. */
export const devHref = adminHref;
