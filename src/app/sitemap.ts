import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getAllProductSlugs, getCompanyBySlug, getGallery } from "@/lib/data";
import { landingUrl, parseHost, tenantUrl } from "@/lib/tenant";

/** Sitemap por host: landing da plataforma ou site de cada empresa. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const h = await headers();
  const target = parseHost(h.get("x-forwarded-host") ?? h.get("host"));

  if (target.kind === "tenant") {
    const company = await getCompanyBySlug(target.slug);
    if (!company || !company.is_live) return [];
    const [slugs, gallery] = await Promise.all([
      getAllProductSlugs(company.id),
      company.features.galeria === false ? Promise.resolve([]) : getGallery(company.id),
    ]);
    const pages = ["/", "/produtos", "/categorias", ...(gallery.length ? ["/galeria"] : []), "/perguntas-frequentes", "/sobre", "/contato", "/privacidade"];
    return [
      ...pages.map((p) => ({ url: tenantUrl(company.slug, p), changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.8 })),
      ...slugs.map((s) => ({ url: tenantUrl(company.slug, `/produtos/${s}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ];
  }

  if (target.kind === "landing" || target.kind === "path") {
    return [
      { url: landingUrl("/"), changeFrequency: "weekly", priority: 1 },
      { url: landingUrl("/cadastro"), changeFrequency: "monthly", priority: 0.8 },
    ];
  }
  return [];
}
