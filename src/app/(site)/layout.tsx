import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { WhatsAppFloat } from "@/components/site/WhatsAppFloat";
import { QuoteCartProvider } from "@/components/site/QuoteCartProvider";
import { QuoteAddedToast } from "@/components/site/QuoteCartWidgets";
import { Analytics } from "@/components/site/Analytics";
import { jsonLdString, localBusinessJsonLd } from "@/lib/seo";
import { getCategories, getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";

export const revalidate = 60;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const wa = whatsappLink(settings.whatsapp, `Olá, ${settings.store_name}! Gostaria de solicitar um orçamento.`);

  return (
    <QuoteCartProvider>
      <div className="flex min-h-screen flex-col">
        <Header whatsappUrl={wa} phone={settings.phone} />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} categories={categories} />
        <WhatsAppFloat href={wa} />
        <QuoteAddedToast />
        <Analytics />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(localBusinessJsonLd(settings)) }} />
      </div>
    </QuoteCartProvider>
  );
}
