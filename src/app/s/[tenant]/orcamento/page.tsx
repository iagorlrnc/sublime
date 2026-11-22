import type { Metadata } from "next";
import { QuoteCartPage } from "@/components/site/QuoteCartPage";
import { getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/utils";
import { tenantFromParams, type TenantParams } from "@/lib/site";

export const metadata: Metadata = {
  title: "Meu orçamento",
  description: "Revise os produtos, tamanhos e quantidades e solicite seu orçamento sem compromisso.",
  robots: { index: false, follow: true },
};

export const revalidate = 60;

export default async function OrcamentoPage({ params }: { params: TenantParams }) {
  const company = await tenantFromParams(params);
  const settings = await getSettings(company.id);
  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 py-10 text-white sm:py-14">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="container-page relative">
          <h1 className="text-3xl font-black text-white sm:text-5xl">Meu orçamento</h1>
          <p className="mt-3 max-w-2xl text-base text-slate-300 sm:text-lg">
            Junte todos os produtos, ajuste cores, tamanhos e quantidades e receba o orçamento em PDF na hora.
          </p>
        </div>
      </section>
      <QuoteCartPage
        whatsappUrl={whatsappLink(settings.whatsapp, `Olá, ${settings.store_name}! Acabei de solicitar um orçamento pelo site.`)}
      />
    </>
  );
}
