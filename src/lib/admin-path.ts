import { headers } from "next/headers";

/**
 * Retorna "/admin" quando o painel está sendo acessado por rota (/admin/*, ex.: *.vercel.app)
 * ou "" quando está sendo acessado pelo subdomínio exclusivo (admin.*).
 */
export async function getAdminPrefix(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(":")[0].toLowerCase();
  return host.startsWith("admin.") ? "" : "/admin";
}

export function adminHref(prefix: string, path: string): string {
  if (!prefix) return path;
  return path === "/" ? prefix : `${prefix}${path}`;
}

