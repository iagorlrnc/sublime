import type { MetadataRoute } from "next";
import { getAllProductSlugs } from "@/lib/data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const slugs = await getAllProductSlugs();

  const staticRoutes: MetadataRoute.Sitemap = ["", "/produtos", "/categorias", "/galeria", "/perguntas-frequentes", "/sobre", "/contato", "/privacidade"].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.8,
  }));

  const productRoutes: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: `${base}/produtos/${slug}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...productRoutes];
}
