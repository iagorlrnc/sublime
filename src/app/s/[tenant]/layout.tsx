import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { WhatsAppFloat } from "@/components/site/WhatsAppFloat";
import { QuoteCartProvider } from "@/components/site/QuoteCartProvider";
import { QuoteAddedToast } from "@/components/site/QuoteCartWidgets";
import { Analytics } from "@/components/site/Analytics";
import { validGaId, validPixelId } from "@/lib/analytics-ids";
import { PlatformLogo } from "@/components/Logo";
import { jsonLdString, localBusinessJsonLd } from "@/lib/seo";
import { getCategories, getCompanyBySlug, getSettings } from "@/lib/data";
import { PLATFORM_NAME, landingUrl, tenantUrl } from "@/lib/tenant";
import { whatsappLink } from "@/lib/utils";

export const revalidate = 60;

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant } = await params;
  const company = await getCompanyBySlug(tenant);
  if (!company) return { title: "Site não encontrado" };
  const s = await getSettings(company.id);
  const image = s.hero_image_url || s.logo_url;
  return {
    metadataBase: new URL(tenantUrl(company.slug)),
    title: {
      absolute: s.tagline ? `${s.store_name} | ${s.tagline}` : s.store_name,
      template: `%s | ${s.store_name}`,
    },
    description: s.hero_subtitle ?? s.tagline ?? `Catálogo e orçamento online de ${s.store_name}.`,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: s.store_name,
      images: image ? [image] : undefined,
    },
    icons: s.logo_url ? { icon: s.logo_url } : undefined,
    robots: company.is_live ? undefined : { index: false, follow: false },
  };
}

/** Site de uma empresa (acessado por <empresa>.dominio.com.br). */
export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { tenant } = await params;
  const company = await getCompanyBySlug(tenant);
  if (!company) notFound();
  if (!company.is_live) return <SiteOffline name={company.name} />;

  const [settings, categories] = await Promise.all([getSettings(company.id), getCategories(company.id)]);
  // Aba "Galeria": aparece sempre que o plano da empresa inclui a galeria
  const showGallery = company.features.galeria !== false;
  const wa = whatsappLink(settings.whatsapp, `Olá, ${settings.store_name}! Gostaria de solicitar um orçamento.`);
  const analytics = company.features.analytics !== false;
  const gaId = analytics ? validGaId(settings.ga_id) : undefined;
  const pixelId = analytics ? validPixelId(settings.meta_pixel_id) : undefined;

  return (
    <QuoteCartProvider>
      <div className="flex min-h-screen flex-col">
        <Header
          whatsappUrl={wa}
          phone={settings.phone}
          brand={{ name: settings.store_name, logoUrl: settings.logo_url, subtitle: settings.city, tagline: settings.tagline }}
          showGallery={showGallery}
        />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} categories={categories} analyticsEnabled={Boolean(gaId || pixelId)} showGallery={showGallery} />
        <WhatsAppFloat href={wa} />
        <QuoteAddedToast />
        <Analytics gaId={gaId} pixelId={pixelId} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(localBusinessJsonLd(settings, tenantUrl(company.slug))) }}
        />
      </div>
    </QuoteCartProvider>
  );
}

/** Assinatura suspensa, cancelada ou teste expirado. */
function SiteOffline({ name }: { name: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <h1 className="text-2xl font-extrabold text-slate-900">{name}</h1>
      <p className="mt-3 max-w-md text-slate-500">Este site está temporariamente indisponível. Volte mais tarde.</p>
      <a href={landingUrl("/")} className="mt-10 opacity-70 transition hover:opacity-100" aria-label={PLATFORM_NAME}>
        <PlatformLogo />
      </a>
    </div>
  );
}
