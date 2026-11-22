import { headers } from "next/headers";
import { getCompanyBySlug } from "./data";
import type { PublicCompany } from "./types";

/** Parâmetro das rotas do site: /s/[tenant]/... (o proxy reescreve <empresa>.dominio para cá). */
export type TenantParams = Promise<{ tenant: string }>;

/** Empresa do site atual. Quem trata "não encontrada" e "fora do ar" é o layout do site. */
export async function tenantFromParams(params: Promise<{ tenant: string }>): Promise<PublicCompany> {
  const { tenant } = await params;
  const company = await getCompanyBySlug(tenant);
  if (!company) {
    const { notFound } = await import("next/navigation");
    notFound();
  }
  return company as PublicCompany;
}

/**
 * Empresa da requisição atual para Server Actions e rotas de API do site.
 * O cabeçalho x-tenant-slug é definido pelo proxy (o que vier do navegador é descartado).
 */
export async function tenantFromRequest(): Promise<PublicCompany | null> {
  const h = await headers();
  const slug = h.get("x-tenant-slug");
  if (!slug) return null;
  return getCompanyBySlug(slug);
}
