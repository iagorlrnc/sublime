import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { landingUrl, parseHost, tenantUrl } from "@/lib/tenant";

/** Painéis (app.* e dev.*) nunca são indexados; landing e sites das empresas sim. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  const target = parseHost(h.get("x-forwarded-host") ?? h.get("host"));

  if (target.kind === "app" || target.kind === "dev" || target.kind === "legacy-admin") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const base = target.kind === "tenant" ? tenantUrl(target.slug) : landingUrl("/");
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/dev", "/s/", "/orcamento"] },
    sitemap: `${base.replace(/\/$/, "")}/sitemap.xml`,
  };
}
