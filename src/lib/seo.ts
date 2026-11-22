import type { Product, Settings } from "./types";
import { onlyDigits } from "./utils";

/** Dados estruturados (schema.org / JSON-LD) para rich results e SEO local. */

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

const abs = (url: string) => (/^https?:\/\//.test(url) ? url : `${siteUrl()}${url.startsWith("/") ? "" : "/"}${url}`);

/** Serializa para <script type="application/ld+json"> sem permitir fechar a tag. */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function localBusinessJsonLd(s: Settings) {
  const base = siteUrl();
  const phone = onlyDigits(s.phone || s.whatsapp);
  const [locality, region] = (s.city ?? "").split(/\s*-\s*/);
  return {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    "@id": `${base}/#empresa`,
    name: s.store_name,
    description: s.tagline ?? undefined,
    url: base,
    logo: abs("/icons/logo.svg"),
    image: abs("/images/hero.jpg"),
    telephone: phone ? `+${phone.startsWith("55") ? phone : `55${phone}`}` : undefined,
    email: s.email ?? undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.address ?? undefined,
      addressLocality: locality || undefined,
      addressRegion: region || undefined,
      addressCountry: "BR",
    },
    areaServed: "BR",
    hasMap: s.maps_url ?? undefined,
    sameAs: s.instagram ? [`https://www.instagram.com/${s.instagram.replace(/^@/, "")}/`] : undefined,
  };
}

export function productJsonLd(p: Product, s: Settings) {
  const url = `${siteUrl()}/produtos/${p.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#produto`,
    name: p.name,
    description: p.short_description || p.description || undefined,
    url,
    image: (p.images.length ? p.images : ["/images/hero.jpg"]).map(abs),
    sku: p.slug,
    category: p.category?.name ?? undefined,
    material: p.fabric ?? undefined,
    color: p.colors.length ? p.colors.map((c) => c.name).join(", ") : undefined,
    size: p.sizes.length ? p.sizes.join(", ") : undefined,
    brand: { "@type": "Brand", name: s.store_name },
    offers:
      p.price !== null
        ? {
            "@type": "Offer",
            url,
            priceCurrency: "BRL",
            price: p.price.toFixed(2),
            availability: "https://schema.org/InStock",
            eligibleQuantity: p.min_quantity ? { "@type": "QuantitativeValue", minValue: p.min_quantity } : undefined,
            seller: { "@id": `${siteUrl()}/#empresa` },
          }
        : undefined,
  };
}
